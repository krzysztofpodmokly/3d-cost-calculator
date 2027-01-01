"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  componentCategories,
  components,
  componentUnits,
  componentUsages,
  type NewComponent,
} from "@/db/schema";
import {
  archiveFailedMessage,
  componentNotFoundMessage,
  componentUsedMessage,
  deleteFailedMessage,
  restoreFailedMessage,
  saveFailedMessage,
  type ComponentFormState,
} from "@/lib/component-form";
import { optionalImageSchema, withStoredImage } from "@/lib/image-upload";
import { invalidPriceMessage, parseEnteredPrice } from "@/lib/pricing";
import { deleteUnusedFiles } from "@/lib/storage";
import { optionalWebAddressSchema } from "@/lib/web-address";

const nameRequired = "Podaj nazwę komponentu.";

const optionalText = (invalidMessage: string) =>
  z
    .string(invalidMessage)
    .trim()
    .transform((text) => text || null);

const componentSchema = z.object({
  name: z.string(nameRequired).trim().min(1, nameRequired),
  category: z.enum(componentCategories, "Wybierz kategorię."),
  unit: z.enum(componentUnits, "Wybierz jednostkę."),
  unitPrice: z.number(invalidPriceMessage),
  image: optionalImageSchema(
    "Nie udało się odczytać zdjęcia. Wybierz je ponownie."
  ),
  supplier: optionalText("Nieprawidłowy dostawca."),
  url: optionalWebAddressSchema,
  notes: optionalText("Nieprawidłowe notatki."),
});

const editedComponentSchema = componentSchema.extend({
  removeImage: z.boolean(),
});

class ComponentNotFoundError extends Error {}
class ComponentUsedError extends Error {}

/** Adds a Component to the Catalog, with its price dated now. */
export async function createComponent(
  formData: FormData
): Promise<ComponentFormState> {
  const parsed = await componentSchema.safeParseAsync(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { image, ...details } = parsed.data;
  try {
    if (image) {
      await withStoredImage(image, (imageKey) =>
        insertComponent({ ...details, imageKey })
      );
    } else {
      insertComponent(details);
    }
  } catch (error) {
    console.error("Creating a Component failed", error);
    return { formError: saveFailedMessage };
  }

  refreshComponents();
  return { saved: true };
}

/**
 * Updates a Component, keeping its image unless another was chosen or it is to
 * be removed. Costs recorded in Products stay as they are.
 */
export async function updateComponent(
  id: number,
  formData: FormData
): Promise<ComponentFormState> {
  const parsed = await editedComponentSchema.safeParseAsync({
    ...readForm(formData),
    removeImage: formData.has("removeImage"),
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { image, removeImage, ...details } = parsed.data;
  let previous: { imageKey: string | null };
  try {
    previous = image
      ? await withStoredImage(image, (imageKey) =>
          updateComponentRow(id, { ...details, imageKey })
        )
      : updateComponentRow(id, {
          ...details,
          ...(removeImage && { imageKey: null }),
        });
  } catch (error) {
    if (error instanceof ComponentNotFoundError) {
      return { formError: componentNotFoundMessage };
    }
    console.error("Updating a Component failed", error);
    return { formError: saveFailedMessage };
  }

  if ((image || removeImage) && previous.imageKey) {
    await deleteUnusedFiles([previous.imageKey]);
  }

  refreshComponents();
  return { saved: true };
}

/** Archives a Component, so it is no longer offered for Products. */
export async function archiveComponent(
  id: number
): Promise<{ error?: string }> {
  return setArchivedAt(id, new Date(), archiveFailedMessage);
}

/** Restores an Archived Component, so it is offered for Products again. */
export async function restoreComponent(
  id: number
): Promise<{ error?: string }> {
  return setArchivedAt(id, null, restoreFailedMessage);
}

/**
 * Deletes a Component that no Product uses, then its image. One that is already
 * gone counts as deleted.
 */
export async function deleteComponent(id: number): Promise<{ error?: string }> {
  let imageKey: string | null;
  try {
    imageKey = deleteComponentRow(id);
  } catch (error) {
    if (error instanceof ComponentUsedError) {
      return { error: componentUsedMessage };
    }
    console.error("Deleting a Component failed", error);
    return { error: deleteFailedMessage };
  }
  if (imageKey) await deleteUnusedFiles([imageKey]);

  refreshComponents();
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
      .update(components)
      .set({ archivedAt })
      .where(eq(components.id, id))
      .run());
  } catch (error) {
    console.error("Archiving or restoring a Component failed", error);
    return { error: failedMessage };
  }
  if (changes === 0) return { error: componentNotFoundMessage };

  refreshComponents();
  return {};
}

/** Refreshes the Catalog and the Product pages, as every Catalog write does. */
function refreshComponents() {
  revalidatePath("/components");
  revalidatePath("/products/[slug]", "page");
}

/** Reads the form's fields; the price is null when its text is invalid. */
function readForm(formData: FormData) {
  return {
    name: formData.get("name"),
    category: formData.get("category"),
    unit: formData.get("unit"),
    unitPrice: parseEnteredPrice(String(formData.get("unitPrice") ?? "")),
    image: formData.get("image"),
    supplier: formData.get("supplier"),
    url: formData.get("url"),
    notes: formData.get("notes"),
  };
}

function insertComponent(component: NewComponent): void {
  getDb().insert(components).values(component).run();
}

/** Updates a Component, dating its price now only when the price or unit changed. */
function updateComponentRow(
  id: number,
  changes: Omit<z.output<typeof componentSchema>, "image"> & {
    imageKey?: string | null;
  }
): { imageKey: string | null } {
  return getDb().transaction((tx) => {
    const previous = tx
      .select({
        unit: components.unit,
        unitPrice: components.unitPrice,
        imageKey: components.imageKey,
      })
      .from(components)
      .where(eq(components.id, id))
      .get();
    if (!previous) throw new ComponentNotFoundError();

    const priceChanged =
      changes.unitPrice !== previous.unitPrice ||
      changes.unit !== previous.unit;
    tx.update(components)
      .set({ ...changes, ...(priceChanged && { priceUpdatedAt: new Date() }) })
      .where(eq(components.id, id))
      .run();
    return previous;
  });
}

/**
 * Deletes a Component and returns the key of its image, if any. The foreign key
 * would also stop deleting a used one.
 */
function deleteComponentRow(id: number): string | null {
  return getDb().transaction((tx) => {
    const usage = tx
      .select({ id: componentUsages.id })
      .from(componentUsages)
      .where(eq(componentUsages.componentId, id))
      .limit(1)
      .get();
    if (usage) throw new ComponentUsedError();

    const deleted = tx
      .delete(components)
      .where(eq(components.id, id))
      .returning({ imageKey: components.imageKey })
      .get();
    return deleted?.imageKey ?? null;
  });
}
