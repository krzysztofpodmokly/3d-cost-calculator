"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { filaments, prints, products, type NewPrint } from "@/db/schema";
import { imageSchema, withStoredImage } from "@/lib/image-upload";
import { calculatePrintCost } from "@/lib/pricing";
import {
  parseDate,
  parseDuration,
  parseQuantity,
  parseWeight,
  saveFailedMessage,
  type PrintFormState,
} from "@/lib/print-form";
import { productNotFoundMessage } from "@/lib/product-form";

const nameRequired = "Podaj nazwę wydruku.";
const filamentRequired = "Wybierz filament.";

const printSchema = z.object({
  name: z.string(nameRequired).trim().min(1, nameRequired),
  image: imageSchema("Dodaj zdjęcie wydruku."),
  filamentId: z
    .string(filamentRequired)
    .regex(/^\d+$/, filamentRequired)
    .transform(Number),
  quantity: z.number("Podaj liczbę całkowitą od 1 do 999 999."),
  filamentUsed: z.number(
    "Podaj wagę od 0,01 do 999 999,99 g, najwyżej 2 miejsca po przecinku."
  ),
  duration: z.number(
    "Podaj czas dłuższy niż 0, w pełnych godzinach i minutach."
  ),
  printedAt: z
    .date("Podaj datę druku.")
    .refine(
      (date) => date <= new Date(),
      "Data druku nie może być z przyszłości."
    ),
  notes: z
    .string("Nieprawidłowe notatki.")
    .trim()
    .transform((notes) => notes || null),
});

class ProductNotFoundError extends Error {}
class FilamentUnavailableError extends Error {}

/** Adds a Print to a Product, costed from its Filament's current Catalog Price. */
export async function createPrint(
  productId: number,
  formData: FormData
): Promise<PrintFormState> {
  const parsed = await printSchema.safeParseAsync(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { image, ...details } = parsed.data;
  try {
    await withStoredImage(image, (imageKey) =>
      insertPrint({ ...details, productId, imageKey })
    );
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return { formError: productNotFoundMessage };
    }
    if (error instanceof FilamentUnavailableError) {
      return {
        fieldErrors: {
          filamentId: ["Ten filament nie jest już dostępny. Wybierz inny."],
        },
      };
    }
    console.error("Creating a Print failed", error);
    return { formError: saveFailedMessage };
  }

  // Both show totals derived from the Prints.
  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  return { saved: true };
}

/** Reads the form's fields; a parsed one is null when its text is invalid. */
function readForm(formData: FormData) {
  const text = (name: string) => String(formData.get(name) ?? "");
  return {
    name: formData.get("name"),
    image: formData.get("image"),
    filamentId: formData.get("filamentId"),
    quantity: parseQuantity(text("quantity")),
    filamentUsed: parseWeight(text("filamentUsed")),
    duration: parseDuration(text("hours"), text("minutes")),
    printedAt: parseDate(text("printedAt")),
    notes: formData.get("notes"),
  };
}

/** Inserts a Print with the Price Snapshot and cost taken from its Filament. */
function insertPrint(
  print: Omit<NewPrint, "price" | "priceBasis" | "cost"> & { quantity: number }
): void {
  getDb().transaction((tx) => {
    const product = tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, print.productId))
      .get();
    if (!product) throw new ProductNotFoundError();

    const snapshot = tx
      .select({
        price: filaments.spoolPrice,
        priceBasis: filaments.spoolWeight,
      })
      .from(filaments)
      .where(
        and(eq(filaments.id, print.filamentId), isNull(filaments.archivedAt))
      )
      .get();
    if (!snapshot) throw new FilamentUnavailableError();

    tx.insert(prints)
      .values({
        ...print,
        ...snapshot,
        cost: calculatePrintCost({
          filamentUsed: print.filamentUsed,
          quantity: print.quantity,
          ...snapshot,
        }),
      })
      .run();
  });
}
