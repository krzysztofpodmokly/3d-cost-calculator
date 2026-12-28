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
