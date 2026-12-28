"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Transaction } from "@/db";
import { filaments, prints, products, type NewPrint } from "@/db/schema";
import {
  deleteUnusedFiles,
  imageSchema,
  replacementImageSchema,
  withStoredImage,
} from "@/lib/image-upload";
import { calculatePrintCost } from "@/lib/pricing";
import {
  deleteFailedMessage,
  parseDate,
  parseDuration,
  parseQuantity,
  parseWeight,
  printNotFoundMessage,
  saveFailedMessage,
  type PrintFormState,
} from "@/lib/print-form";
import { productNotFoundMessage } from "@/lib/product-form";

const nameRequired = "Podaj nazwę wydruku.";
const imageRequired = "Dodaj zdjęcie wydruku.";
const filamentRequired = "Wybierz filament.";

const printSchema = z.object({
  name: z.string(nameRequired).trim().min(1, nameRequired),
  image: imageSchema(imageRequired),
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

const editedPrintSchema = printSchema.extend({
  image: replacementImageSchema(imageRequired),
});

/** The columns of a Print entered in the form. */
type PrintInput = Omit<z.output<typeof printSchema>, "image">;

class ProductNotFoundError extends Error {}
class PrintNotFoundError extends Error {}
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
    return saveError(error);
  }

  refreshTotals();
  return { saved: true };
}

/**
 * Updates a Print, keeping its image when none was chosen. The cost follows the
 * Print's own Price Snapshot unless its Filament changes.
 */
export async function updatePrint(
  id: number,
  formData: FormData
): Promise<PrintFormState> {
  const parsed = await editedPrintSchema.safeParseAsync(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { image, ...details } = parsed.data;
  let previous: { imageKey: string };
  try {
    previous = image
      ? await withStoredImage(image, (imageKey) =>
          updatePrintRow(id, { ...details, imageKey })
        )
      : updatePrintRow(id, details);
  } catch (error) {
    return saveError(error);
  }

  if (image) await deleteUnusedFiles([previous.imageKey]);

  refreshTotals();
  return { saved: true };
}

/**
 * Deletes a Print and its image. A Print that is already gone counts as deleted.
 */
export async function deletePrint(id: number): Promise<{ error?: string }> {
  let deleted: { imageKey: string } | undefined;
  try {
    deleted = getDb()
      .delete(prints)
      .where(eq(prints.id, id))
      .returning({ imageKey: prints.imageKey })
      .get();
  } catch (error) {
    console.error("Deleting a Print failed", error);
    return { error: deleteFailedMessage };
  }
  if (deleted) await deleteUnusedFiles([deleted.imageKey]);

  refreshTotals();
  return {};
}

/** Turns a failed write into errors for the form; unexpected ones are logged. */
function saveError(error: unknown): PrintFormState {
  if (error instanceof ProductNotFoundError) {
    return { formError: productNotFoundMessage };
  }
  if (error instanceof PrintNotFoundError) {
    return { formError: printNotFoundMessage };
  }
  if (error instanceof FilamentUnavailableError) {
    return {
      fieldErrors: {
        filamentId: ["Ten filament nie jest już dostępny. Wybierz inny."],
      },
    };
  }
  console.error("Saving a Print failed", error);
  return { formError: saveFailedMessage };
}

/** Refreshes the pages that show totals derived from the Prints. */
function refreshTotals() {
  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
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
  print: PrintInput & Pick<NewPrint, "productId" | "imageKey">
): void {
  getDb().transaction((tx) => {
    const product = tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, print.productId))
      .get();
    if (!product) throw new ProductNotFoundError();

    const snapshot = catalogSnapshot(tx, print.filamentId);
    tx.insert(prints)
      .values({
        ...print,
        ...snapshot,
        cost: calculatePrintCost({ ...print, ...snapshot }),
      })
      .run();
  });
}

/** Updates a Print, with a new Price Snapshot only when its Filament changed. */
function updatePrintRow(
  id: number,
  changes: PrintInput & { imageKey?: string }
): { imageKey: string } {
  return getDb().transaction((tx) => {
    const previous = tx
      .select({
        filamentId: prints.filamentId,
        imageKey: prints.imageKey,
        price: prints.price,
        priceBasis: prints.priceBasis,
      })
      .from(prints)
      .where(eq(prints.id, id))
      .get();
    if (!previous) throw new PrintNotFoundError();

    // The Print's own Filament may have been archived since, so it is not looked up.
    const snapshot =
      changes.filamentId === previous.filamentId
        ? { price: previous.price, priceBasis: previous.priceBasis }
        : catalogSnapshot(tx, changes.filamentId);
    tx.update(prints)
      .set({
        ...changes,
        ...snapshot,
        cost: calculatePrintCost({ ...changes, ...snapshot }),
      })
      .where(eq(prints.id, id))
      .run();
    return previous;
  });
}

/** Reads the current Catalog Price of a Filament that is not archived. */
function catalogSnapshot(
  tx: Transaction,
  filamentId: number
): { price: number; priceBasis: number } {
  const snapshot = tx
    .select({ price: filaments.spoolPrice, priceBasis: filaments.spoolWeight })
    .from(filaments)
    .where(and(eq(filaments.id, filamentId), isNull(filaments.archivedAt)))
    .get();
  if (!snapshot) throw new FilamentUnavailableError();
  return snapshot;
}
