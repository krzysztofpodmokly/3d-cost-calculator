// The single list of accepted image formats, for uploads and for serving.

export const imageFormats = [
  { extension: "jpg", mimeType: "image/jpeg" },
  { extension: "png", mimeType: "image/png" },
  { extension: "webp", mimeType: "image/webp" },
] as const;

export type ImageFormat = (typeof imageFormats)[number];

/** Finds the format of a stored image by the extension in its storage key. */
export function imageFormatOfKey(key: string): ImageFormat | undefined {
  return imageFormats.find(({ extension }) => key.endsWith(`.${extension}`));
}

/** Largest accepted image, in bytes. next.config.ts allows slightly bigger requests. */
export const maxImageSize = 10 * 1024 * 1024;

/** Detects an accepted format from the file's leading bytes, ignoring its name. */
export function detectImageFormat(bytes: Uint8Array): ImageFormat | undefined {
  // Latin-1 maps every byte to one character, so signatures compare as text.
  const header = String.fromCharCode(...bytes.subarray(0, 12));
  const extension = header.startsWith("\xff\xd8\xff")
    ? "jpg"
    : header.startsWith("\x89PNG\r\n\x1a\n")
      ? "png"
      : /^RIFF[^]{4}WEBP$/.test(header)
        ? "webp"
        : undefined;
  return imageFormats.find((format) => format.extension === extension);
}
