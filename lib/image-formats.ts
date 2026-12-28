// The single list of accepted image formats, for uploads and for serving.

export const imageFormats = [
  {
    extension: "jpg",
    mimeType: "image/jpeg",
    signature: /^\xff\xd8\xff/,
  },
  {
    extension: "png",
    mimeType: "image/png",
    signature: /^\x89PNG\r\n\x1a\n/,
  },
  {
    extension: "webp",
    mimeType: "image/webp",
    signature: /^RIFF[^]{4}WEBP/,
  },
] as const;

export type ImageFormat = (typeof imageFormats)[number];

/** Finds the format of a stored image by the extension in its storage key. */
export function imageFormatOfKey(key: string): ImageFormat | undefined {
  return imageFormats.find(({ extension }) => key.endsWith(`.${extension}`));
}

/** Largest accepted image, in bytes. next.config.ts allows slightly bigger requests. */
export const maxImageSize = 10 * 1024 * 1024;

export const imageTooLargeMessage = "Zdjęcie może mieć najwyżej 10 MB.";

/** Detects an accepted format from the file's leading bytes, ignoring its name. */
export function detectImageFormat(bytes: Uint8Array): ImageFormat | undefined {
  // One character per byte, so the signatures can match it as text.
  const header = String.fromCharCode(...bytes.subarray(0, 12));
  return imageFormats.find(({ signature }) => signature.test(header));
}
