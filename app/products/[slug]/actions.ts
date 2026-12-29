"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Transaction } from "@/db";
import {
  filaments,
  prints,
  products,
  type NewPrint,
  type Print,
} from "@/db/schema";
import {
  imageSchema,
  replacementImageSchema,
  withStoredImage,
} from "@/lib/image-upload";
import {
  calculatePrintCost,
  invalidFilamentPriceMessage,
  parseFilamentPrice,
  pricePerKilogram,
  type FilamentPrice,
} from "@/lib/pricing";
import {
  costTooLargeMessage,
  deleteFailedMessage,
  parseDate,
  parseDuration,
  parseQuantity,
  printNotFoundMessage,
  saveFailedMessage,
  type PrintFormState,
} from "@/lib/print-form";
import { productNotFoundMessage } from "@/lib/product-form";
import { projectFileDeleteFailedMessage } from "@/lib/project-file-formats";
import { deleteUnusedFiles } from "@/lib/storage";
import { invalidWeightMessage, parseWeight } from "@/lib/weight";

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
  // Undefined without a Price Override, null when malformed.
  pricePerKg: z.number(invalidFilamentPriceMessage).optional(),
  quantity: z.number("Podaj liczbę całkowitą od 1 do 999 999."),
  filamentUsed: z.number(invalidWeightMessage),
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

/** What the form enters for a Print; `pricePerKg` is its Price Override. */
type PrintInput = Omit<z.output<typeof printSchema>, "image">;

class ProductNotFoundError extends Error {}
class PrintNotFoundError extends Error {}
class FilamentUnavailableError extends Error {}
class CostTooLargeError extends Error {}

/**
 * Adds a Print to a Product, costed from its Filament's current Catalog Price or
 * a Price Override.
 */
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
 * Print's own Price Snapshot unless its Filament or Price Override changes.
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

/**
 * Deletes a Product's Project File. A file or Product that is already gone
 * counts as deleted.
 */
export async function deleteProjectFile(
  productId: number
): Promise<{ error?: string }> {
  let key: string | null;
  try {
    key = clearProjectFile(productId);
  } catch (error) {
    console.error("Deleting a Project File failed", error);
    return { error: projectFileDeleteFailedMessage };
  }
  if (key) await deleteUnusedFiles([key]);

  revalidatePath("/products/[slug]", "page");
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
  if (error instanceof CostTooLargeError) {
    return { formError: costTooLargeMessage };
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
    pricePerKg: formData.has("priceOverride")
      ? parseFilamentPrice(text("pricePerKg"))
      : undefined,
    quantity: parseQuantity(text("quantity")),
    filamentUsed: parseWeight(text("filamentUsed")),
    duration: parseDuration(text("hours"), text("minutes")),
    printedAt: parseDate(text("printedAt")),
    notes: formData.get("notes"),
  };
}

/** Inserts a Print with its Price Snapshot and cost. */
function insertPrint({
  pricePerKg,
  ...print
}: PrintInput & Pick<NewPrint, "productId" | "imageKey">): void {
  getDb().transaction((tx) => {
    const product = tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, print.productId))
      .get();
    if (!product) throw new ProductNotFoundError();

    const snapshot = priceSnapshot(tx, print.filamentId, pricePerKg);
    tx.insert(prints)
      .values({
        ...print,
        ...snapshot,
        cost: storableCost({ ...print, ...snapshot }),
      })
      .run();
  });
}

/** Updates a Print, with a new Price Snapshot only when needed. */
function updatePrintRow(
  id: number,
  { pricePerKg, ...changes }: PrintInput & { imageKey?: string }
): { imageKey: string } {
  return getDb().transaction((tx) => {
    const previous = tx
      .select({
        filamentId: prints.filamentId,
        imageKey: prints.imageKey,
        price: prints.price,
        priceBasis: prints.priceBasis,
        priceOverridden: prints.priceOverridden,
      })
      .from(prints)
      .where(eq(prints.id, id))
      .get();
    if (!previous) throw new PrintNotFoundError();

    const snapshot = priceSnapshot(
      tx,
      changes.filamentId,
      pricePerKg,
      previous
    );
    tx.update(prints)
      .set({
        ...changes,
        ...snapshot,
        cost: storableCost({ ...changes, ...snapshot }),
      })
      .where(eq(prints.id, id))
      .run();
    return previous;
  });
}

/** Empties a Product's Project File columns and returns the key they had. */
function clearProjectFile(productId: number): string | null {
  return getDb().transaction((tx) => {
    const product = tx
      .select({ key: products.projectFileKey })
      .from(products)
      .where(eq(products.id, productId))
      .get();
    if (!product?.key) return null;

    tx.update(products)
      .set({
        projectFileKey: null,
        projectFileName: null,
        projectFileFormat: null,
        projectFileSize: null,
      })
      .where(eq(products.id, productId))
      .run();
    return product.key;
  });
}

type PriceSnapshot = FilamentPrice & Pick<Print, "priceOverridden">;

/**
 * The Price Snapshot to save: the Price Override, or else the Catalog Price. An
 * edited Print keeps its previous one while it has the same Filament and neither
 * had nor gets a Price Override.
 */
function priceSnapshot(
  tx: Transaction,
  filamentId: number,
  pricePerKg: number | undefined,
  previous?: PriceSnapshot & Pick<Print, "filamentId">
): PriceSnapshot {
  const sameFilament = previous?.filamentId === filamentId;
  if (sameFilament && pricePerKg === undefined && !previous.priceOverridden) {
    const { price, priceBasis } = previous;
    return { price, priceBasis, priceOverridden: false };
  }

  // Read even with a Price Override, as it rejects an unavailable Filament. The
  // Print's own Filament stays available after it was archived.
  const catalog = catalogSnapshot(tx, filamentId, {
    allowArchived: sameFilament,
  });
  return pricePerKg === undefined
    ? { ...catalog, priceOverridden: false }
    : { ...pricePerKilogram(pricePerKg), priceOverridden: true };
}

/** The Print Cost, unless it is too large to store exactly. */
function storableCost(print: Parameters<typeof calculatePrintCost>[0]): number {
  const cost = calculatePrintCost(print);
  if (!Number.isSafeInteger(cost)) throw new CostTooLargeError();
  return cost;
}

/** Reads the current Catalog Price of a Filament that may be used. */
function catalogSnapshot(
  tx: Transaction,
  filamentId: number,
  { allowArchived }: { allowArchived: boolean }
): FilamentPrice {
  const snapshot = tx
    .select({ price: filaments.spoolPrice, priceBasis: filaments.spoolWeight })
    .from(filaments)
    .where(
      and(
        eq(filaments.id, filamentId),
        allowArchived ? undefined : isNull(filaments.archivedAt)
      )
    )
    .get();
  if (!snapshot) throw new FilamentUnavailableError();
  return snapshot;
}
