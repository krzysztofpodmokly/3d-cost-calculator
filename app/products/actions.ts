"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Transaction } from "@/db";
import { prints, products, type NewProduct } from "@/db/schema";
import {
  imageSchema,
  optionalImageSchema,
  withStoredImage,
} from "@/lib/image-upload";
import {
  deleteFailedMessage,
  productNotFoundMessage,
  saveFailedMessage,
  type ProductFormState,
} from "@/lib/product-form";
import { slugify, uniqueSlug } from "@/lib/slug";
import { deleteUnusedFiles } from "@/lib/storage";

const nameRequired = "Podaj nazwę produktu.";
const imageRequired = "Dodaj zdjęcie produktu.";

const productSchema = z.object({
  name: z.string(nameRequired).trim().min(1, nameRequired),
  description: z
    .string("Nieprawidłowy opis.")
    .trim()
    .transform((description) => description || null),
  image: imageSchema(imageRequired),
});

const editedProductSchema = productSchema.extend({
  image: optionalImageSchema(imageRequired),
});

class ProductNotFoundError extends Error {}

/** Creates a Product and opens its page, or returns errors for the form. */
export async function createProduct(
  formData: FormData
): Promise<ProductFormState> {
  const parsed = await productSchema.safeParseAsync(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { image, ...details } = parsed.data;
  let slug: string;
  try {
    slug = await withStoredImage(image, (imageKey) =>
      insertProduct({ ...details, imageKey })
    );
  } catch (error) {
    console.error("Creating a Product failed", error);
    return { formError: saveFailedMessage };
  }

  revalidatePath("/products");
  redirect(`/products/${slug}`);
}

/**
 * Updates a Product, keeping its image when none was chosen. Opens the new
 * address when the slug changed; otherwise the caller stays on the page.
 */
export async function updateProduct(
  id: number,
  formData: FormData
): Promise<ProductFormState> {
  const parsed = await editedProductSchema.safeParseAsync(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { image, ...details } = parsed.data;
  let previous: { slug: string; imageKey: string };
  let slug: string;
  try {
    ({ previous, slug } = image
      ? await withStoredImage(image, (imageKey) =>
          updateProductRow(id, { ...details, imageKey })
        )
      : updateProductRow(id, details));
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return { formError: productNotFoundMessage };
    }
    console.error("Updating a Product failed", error);
    return { formError: saveFailedMessage };
  }

  if (image) await deleteUnusedFiles([previous.imageKey]);

  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  // The old address no longer exists, so keep it out of the history.
  if (slug !== previous.slug) redirect(`/products/${slug}`, "replace");
  return { saved: true };
}

/**
 * Deletes a Product with its Prints, all their files, and its Component Usages,
 * then opens the list. The Components and their images stay in the Catalog.
 * A Product that is already gone counts as deleted.
 */
export async function deleteProduct(id: number): Promise<{ error: string }> {
  let fileKeys: string[];
  try {
    fileKeys = deleteProductRow(id);
  } catch (error) {
    console.error("Deleting a Product failed", error);
    return { error: deleteFailedMessage };
  }
  await deleteUnusedFiles(fileKeys);

  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  // Shows how many Products use each Component.
  revalidatePath("/components");
  // The Product's address no longer exists, so keep it out of the history.
  redirect("/products", "replace");
}

function readForm(formData: FormData) {
  return {
    name: formData.get("name"),
    description: formData.get("description"),
    image: formData.get("image"),
  };
}

/** Inserts a Product under the first free slug for its name and returns the slug. */
function insertProduct(
  product: Pick<NewProduct, "name" | "description" | "imageKey">
): string {
  return getDb().transaction((tx) => {
    const slug = freeSlug(tx, product.name);
    tx.insert(products)
      .values({ ...product, slug })
      .run();
    return slug;
  });
}

/** Updates a Product, with a new slug only when its name changed. */
function updateProductRow(
  id: number,
  changes: Pick<NewProduct, "name" | "description"> & { imageKey?: string }
) {
  return getDb().transaction((tx) => {
    const previous = tx
      .select({
        name: products.name,
        slug: products.slug,
        imageKey: products.imageKey,
      })
      .from(products)
      .where(eq(products.id, id))
      .get();
    if (!previous) throw new ProductNotFoundError();

    const slug =
      changes.name === previous.name
        ? previous.slug
        : freeSlug(tx, changes.name, id);
    tx.update(products)
      .set({ ...changes, slug })
      .where(eq(products.id, id))
      .run();
    return { previous, slug };
  });
}

/** Deletes a Product with its Prints and returns the keys of all their files. */
function deleteProductRow(id: number): string[] {
  return getDb().transaction((tx) => {
    // Read before the delete, because the cascade removes the Prints.
    const printImages = tx
      .select({ key: prints.imageKey })
      .from(prints)
      .where(eq(prints.productId, id))
      .all();
    const product = tx
      .delete(products)
      .where(eq(products.id, id))
      .returning({
        imageKey: products.imageKey,
        projectFileKey: products.projectFileKey,
      })
      .get();
    if (!product) return [];

    return [
      product.imageKey,
      ...(product.projectFileKey ? [product.projectFileKey] : []),
      ...printImages.map(({ key }) => key),
    ];
  });
}

/** Finds the first free slug for a name, ignoring the given Product's own slug. */
function freeSlug(tx: Transaction, name: string, ownId?: number): string {
  const taken = tx
    .select({ slug: products.slug })
    .from(products)
    .where(ownId === undefined ? undefined : ne(products.id, ownId))
    .all();
  return uniqueSlug(slugify(name), new Set(taken.map((row) => row.slug)));
}
