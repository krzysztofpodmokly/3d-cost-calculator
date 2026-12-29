"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { filamentMaterials, filaments, prints } from "@/db/schema";
import {
  archiveFailedMessage,
  deleteFailedMessage,
  filamentNotFoundMessage,
  filamentUsedMessage,
  parseColorHex,
  restoreFailedMessage,
  saveFailedMessage,
  type FilamentFormState,
} from "@/lib/filament-form";
import { invalidFilamentPriceMessage, parseFilamentPrice } from "@/lib/pricing";
import { invalidWeightMessage, parseWeight } from "@/lib/weight";

const manufacturerRequired = "Podaj producenta.";
const nameRequired = "Podaj nazwę filamentu.";
const colorNameRequired = "Podaj nazwę koloru.";
const invalidUrl = "Podaj pełny adres zaczynający się od http:// lub https://.";

const filamentSchema = z.object({
  manufacturer: z
    .string(manufacturerRequired)
    .trim()
    .min(1, manufacturerRequired),
  name: z.string(nameRequired).trim().min(1, nameRequired),
  material: z.enum(filamentMaterials, "Wybierz materiał."),
  colorName: z.string(colorNameRequired).trim().min(1, colorNameRequired),
  // Undefined when left blank, null when malformed.
  colorHex: z
    .string("Podaj kod w formacie #rrggbb, np. #ff0000.")
    .optional()
    .transform((colorHex) => colorHex ?? null),
  spoolWeight: z.number(invalidWeightMessage),
  spoolPrice: z.number(invalidFilamentPriceMessage),
  url: z
    .string(invalidUrl)
    .trim()
    .refine((url) => !url || isWebAddress(url), invalidUrl)
    .transform((url) => url || null),
});

class FilamentNotFoundError extends Error {}
class FilamentUsedError extends Error {}

/** Adds a Filament to the Catalog, with its price dated now. */
export async function createFilament(
  formData: FormData
): Promise<FilamentFormState> {
  const parsed = filamentSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    getDb().insert(filaments).values(parsed.data).run();
  } catch (error) {
    console.error("Creating a Filament failed", error);
    return { formError: saveFailedMessage };
  }

  refreshFilaments();
  return { saved: true };
}

/** Updates a Filament. Saved Prints keep their Price Snapshots and costs. */
export async function updateFilament(
  id: number,
  formData: FormData
): Promise<FilamentFormState> {
  const parsed = filamentSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    updateFilamentRow(id, parsed.data);
  } catch (error) {
    if (error instanceof FilamentNotFoundError) {
      return { formError: filamentNotFoundMessage };
    }
    console.error("Updating a Filament failed", error);
    return { formError: saveFailedMessage };
  }

  refreshFilaments();
  return { saved: true };
}

/** Archives a Filament, so it is no longer offered for new Prints. */
export async function archiveFilament(id: number): Promise<{ error?: string }> {
  return setArchivedAt(id, new Date(), archiveFailedMessage);
}

/** Restores an Archived Filament, so it is offered for new Prints again. */
export async function restoreFilament(id: number): Promise<{ error?: string }> {
  return setArchivedAt(id, null, restoreFailedMessage);
}

/**
 * Deletes a Filament that no Print uses. One that is already gone counts as
 * deleted.
 */
export async function deleteFilament(id: number): Promise<{ error?: string }> {
  try {
    deleteFilamentRow(id);
  } catch (error) {
    if (error instanceof FilamentUsedError) {
      return { error: filamentUsedMessage };
    }
    console.error("Deleting a Filament failed", error);
    return { error: deleteFailedMessage };
  }

  refreshFilaments();
  return {};
}

function setArchivedAt(
  id: number,
  archivedAt: Date | null,
  failedMessage: string
): { error?: string } {
  let changes: number;
  try {
    ({ changes } = getDb()
      .update(filaments)
      .set({ archivedAt })
      .where(eq(filaments.id, id))
      .run());
  } catch (error) {
    console.error("Archiving or restoring a Filament failed", error);
    return { error: failedMessage };
  }
  if (changes === 0) return { error: filamentNotFoundMessage };

  refreshFilaments();
  return {};
}

/** Refreshes the Catalog and the Product pages, which show and offer Filaments. */
function refreshFilaments() {
  revalidatePath("/filaments");
  revalidatePath("/products/[slug]", "page");
}

/** Reads the form's fields; a parsed one is null when its text is invalid. */
function readForm(formData: FormData) {
  const text = (name: string) => String(formData.get(name) ?? "");
  return {
    manufacturer: formData.get("manufacturer"),
    name: formData.get("name"),
    material: formData.get("material"),
    colorName: formData.get("colorName"),
    colorHex: text("colorHex").trim()
      ? parseColorHex(text("colorHex"))
      : undefined,
    spoolWeight: parseWeight(text("spoolWeight")),
    spoolPrice: parseFilamentPrice(text("spoolPrice")),
    url: text("url"),
  };
}

/** Updates a Filament, dating its price now only when the price or weight changed. */
function updateFilamentRow(
  id: number,
  changes: z.output<typeof filamentSchema>
): void {
  getDb().transaction((tx) => {
    const previous = tx
      .select({
        spoolPrice: filaments.spoolPrice,
        spoolWeight: filaments.spoolWeight,
      })
      .from(filaments)
      .where(eq(filaments.id, id))
      .get();
    if (!previous) throw new FilamentNotFoundError();

    const priceChanged =
      changes.spoolPrice !== previous.spoolPrice ||
      changes.spoolWeight !== previous.spoolWeight;
    tx.update(filaments)
      .set({ ...changes, ...(priceChanged && { priceUpdatedAt: new Date() }) })
      .where(eq(filaments.id, id))
      .run();
  });
}

/** Deletes a Filament; the foreign key would also stop deleting a used one. */
function deleteFilamentRow(id: number): void {
  getDb().transaction((tx) => {
    const print = tx
      .select({ id: prints.id })
      .from(prints)
      .where(eq(prints.filamentId, id))
      .limit(1)
      .get();
    if (print) throw new FilamentUsedError();

    tx.delete(filaments).where(eq(filaments.id, id)).run();
  });
}

/** The prefix is checked too, as `URL` also accepts "https:example.com". */
function isWebAddress(url: string): boolean {
  return /^https?:\/\//i.test(url) && URL.canParse(url);
}
