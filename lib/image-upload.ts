// What the Server Actions share for validating, storing, and removing images.

import "server-only";

import { z } from "zod";
import {
  detectImageFormat,
  imageTooLargeMessage,
  maxImageSize,
} from "@/lib/image-formats";
import { deleteFile, saveFile } from "@/lib/storage";

export type NewImage = z.output<ReturnType<typeof imageSchema>>;

/** Validates an uploaded image, reporting a missing one with the given message. */
export function imageSchema(requiredMessage: string) {
  return (
    z
      .instanceof(File, { error: requiredMessage })
      // Browsers send an empty file when none was chosen.
      .refine(({ size }) => size > 0, requiredMessage)
      .refine(({ size }) => size <= maxImageSize, imageTooLargeMessage)
      .transform(async (file, context) => {
        const content = new Uint8Array(await file.arrayBuffer());
        const format = detectImageFormat(content);
        if (!format) {
          context.addIssue("Wybierz zdjęcie w formacie JPG, PNG lub WebP.");
          return z.NEVER;
        }
        return { content, extension: format.extension };
      })
  );
}

/**
 * Like `imageSchema`, but gives undefined when no file was chosen, to keep the
 * current image. A form without the image field is still an error.
 */
export function replacementImageSchema(requiredMessage: string) {
  return z.preprocess(
    // Browsers send an empty file when none was chosen.
    (file) => (file instanceof File && file.size === 0 ? undefined : file),
    imageSchema(requiredMessage).optional()
  );
}

/** Stores the image, then writes the row; a failed write deletes the image. */
export async function withStoredImage<T>(
  image: NewImage,
  write: (imageKey: string) => T
): Promise<T> {
  const { key } = await saveFile(image.content, image.extension);
  try {
    return write(key);
  } catch (error) {
    await deleteFile(key);
    throw error;
  }
}

/** Deletes files no row uses any more. Failures are only logged: a leftover file is harmless. */
export async function deleteUnusedFiles(keys: string[]): Promise<void> {
  for (const result of await Promise.allSettled(keys.map(deleteFile))) {
    if (result.status === "rejected") {
      console.error("Deleting an unused file failed", result.reason);
    }
  }
}
