// What the Server Actions share for validating and storing images.

import "server-only";

import { z } from "zod";
import {
  detectImageFormat,
  imageTooLargeMessage,
  maxImageSize,
} from "@/lib/image-formats";
import { withStoredFile } from "@/lib/storage";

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
 * Like `imageSchema`, but gives undefined when no file was chosen. A form
 * without the image field is still an error, as the client leaves out an image
 * that is too large to send.
 */
export function optionalImageSchema(requiredMessage: string) {
  return z.preprocess(
    // Browsers send an empty file when none was chosen.
    (file) => (file instanceof File && file.size === 0 ? undefined : file),
    imageSchema(requiredMessage).optional()
  );
}

/** Stores the image, then writes the row; a failed write deletes the image. */
export function withStoredImage<T>(
  image: NewImage,
  write: (imageKey: string) => T
): Promise<T> {
  return withStoredFile(image.content, image.extension, ({ key }) =>
    write(key)
  );
}
