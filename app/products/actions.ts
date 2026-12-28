"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { detectImageFormat, maxImageSize } from "@/lib/image-formats";
import {
  imageTooLargeMessage,
  saveFailedMessage,
  type ProductFormState,
} from "@/lib/product-form";
import { slugify, uniqueSlug } from "@/lib/slug";
import { deleteFile, saveFile } from "@/lib/storage";

const nameRequired = "Podaj nazwę produktu.";
const imageRequired = "Dodaj zdjęcie produktu.";

const productSchema = z.object({
  name: z.string(nameRequired).trim().min(1, nameRequired),
  description: z
    .string("Nieprawidłowy opis.")
    .trim()
    .transform((description) => description || null),
  image: z
    .instanceof(File, { error: imageRequired })
    // Browsers send an empty file when none was chosen.
    .refine(({ size }) => size > 0, imageRequired)
    .refine(({ size }) => size <= maxImageSize, imageTooLargeMessage)
    .transform(async (file, context) => {
      const content = new Uint8Array(await file.arrayBuffer());
      const format = detectImageFormat(content);
      if (!format) {
        context.addIssue("Wybierz zdjęcie w formacie JPG, PNG lub WebP.");
        return z.NEVER;
      }
      return { content, extension: format.extension };
    }),
});

/** Creates a Product and opens its page, or returns errors for the form. */
export async function createProduct(
  formData: FormData
): Promise<ProductFormState> {
  const parsed = await productSchema.safeParseAsync({
    name: formData.get("name"),
    description: formData.get("description"),
    image: formData.get("image"),
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { name, description, image } = parsed.data;
  let slug: string;
  try {
    const { key } = await saveFile(image.content, image.extension);
    try {
      slug = insertProduct({ name, description, imageKey: key });
    } catch (error) {
      await deleteFile(key);
      throw error;
    }
  } catch (error) {
    console.error("Creating a Product failed", error);
    return { formError: saveFailedMessage };
  }

  revalidatePath("/products");
  redirect(`/products/${slug}`);
}

/** Inserts a Product under the first free slug for its name and returns the slug. */
function insertProduct(
  product: Pick<
    typeof products.$inferInsert,
    "name" | "description" | "imageKey"
  >
): string {
  return getDb().transaction((tx) => {
    const taken = tx.select({ slug: products.slug }).from(products).all();
    const slug = uniqueSlug(
      slugify(product.name),
      new Set(taken.map((row) => row.slug))
    );
    tx.insert(products)
      .values({ ...product, slug })
      .run();
    return slug;
  });
}
