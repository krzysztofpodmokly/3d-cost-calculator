// The single list of supported Project File formats, for the file input,
// uploads, validation, downloads, and the preview. Runs in the browser and on
// the server.

import type { ModelLoader } from "@/lib/model-loader";

export type ProjectFileFormat = {
  extension: string;
  /** Name for display. */
  label: string;
  mimeType: string;
  /** Unit of the coordinates, or null when each file states its own. */
  unit: "millimeter" | null;
  upAxis: "z";
  /** Checks the file type by its first `headSize` bytes and its size in bytes. */
  matches: (head: Uint8Array, size: number) => boolean;
  /** Imports the preview's loader on demand. */
  importLoader: () => Promise<ModelLoader>;
};

export const projectFileFormats: readonly ProjectFileFormat[] = [
  {
    extension: "3mf",
    label: "3MF",
    mimeType: "model/3mf",
    unit: null,
    upAxis: "z",
    // A 3MF is a ZIP archive.
    matches: (head) => /^PK\x03\x04/.test(toText(head)),
    importLoader: async () => (await import("@/lib/load-3mf")).load3mf,
  },
  {
    extension: "stl",
    label: "STL",
    mimeType: "model/stl",
    unit: "millimeter",
    upAxis: "z",
    matches: (head, size) => isBinaryStl(head, size) || isTextStl(head),
    importLoader: async () => (await import("@/lib/load-stl")).loadStl,
  },
];

/** How many leading bytes the content check needs. */
export const headSize = 1024;

/** Largest accepted Project File, in bytes. */
export const maxProjectFileSize = 100 * 1024 * 1024;

const formatNames = projectFileFormats.map(({ label }) => label).join(" lub ");

/** The accepted formats and the size limit, for display. */
export const projectFileHint = `${formatNames}, najwyżej 100 MB.`;

export const projectFileUploadFailedMessage =
  "Nie udało się wysłać pliku. Spróbuj ponownie.";
export const projectFilePreviewFailedMessage =
  "Nie udało się wyświetlić podglądu. Plik nadal możesz pobrać.";
export const projectFileDeleteFailedMessage =
  "Nie udało się usunąć pliku. Spróbuj ponownie.";

/** Why a file is refused, with the HTTP status that reports it. */
export type ProjectFileProblem = { message: string; status: number };

export const unsupportedFormat: ProjectFileProblem = {
  message: `Wybierz plik w formacie ${formatNames}.`,
  status: 415,
};
export const fileTooLarge: ProjectFileProblem = {
  message: "Plik projektu może mieć najwyżej 100 MB.",
  status: 413,
};
const emptyFile: ProjectFileProblem = {
  message: "Ten plik jest pusty.",
  status: 400,
};
const contentMismatch: ProjectFileProblem = {
  message: `Zawartość pliku nie pasuje do jego rozszerzenia. Wybierz prawidłowy plik ${formatNames}.`,
  status: 415,
};

/** Finds the format by the extension of a file name, ignoring case. */
export function projectFileFormatOf(
  name: string
): ProjectFileFormat | undefined {
  const lowerCaseName = name.toLowerCase();
  return projectFileFormats.find(({ extension }) =>
    lowerCaseName.endsWith(`.${extension}`)
  );
}

/** Checks a file's size and, by its first `headSize` bytes, its content. */
export function findContentProblem(
  format: ProjectFileFormat,
  head: Uint8Array,
  size: number
): ProjectFileProblem | undefined {
  if (size === 0) return emptyFile;
  if (size > maxProjectFileSize) return fileTooLarge;
  if (!format.matches(head, size)) return contentMismatch;
}

/** An 80-byte header, the number of triangles, and 50 bytes for each of them. */
export function isBinaryStl(head: Uint8Array, size: number): boolean {
  if (head.byteLength < 84) return false;
  const triangles = new DataView(head.buffer, head.byteOffset).getUint32(
    80,
    true
  );
  return size === 84 + triangles * 50;
}

function isTextStl(head: Uint8Array): boolean {
  return /^\s*solid\b[^\0]*\b(facet|endsolid)\b/i.test(toText(head));
}

/** One character per byte, so patterns can match the bytes as text. */
function toText(bytes: Uint8Array): string {
  return String.fromCharCode(...bytes.subarray(0, headSize));
}
