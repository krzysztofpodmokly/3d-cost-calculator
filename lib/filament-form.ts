// What the Filament dialogs and their Server Actions share. The form parses its inputs
// with the same functions as the server, so its previews match what gets saved.

export const saveFailedMessage =
  "Nie udało się zapisać filamentu. Spróbuj ponownie.";
export const filamentNotFoundMessage = "Ten filament już nie istnieje.";

export type FilamentFormState = {
  fieldErrors?: {
    manufacturer?: string[];
    name?: string[];
    material?: string[];
    colorName?: string[];
    colorHex?: string[];
    spoolWeight?: string[];
    spoolPrice?: string[];
    url?: string[];
  };
  /** A failure that concerns no single field. */
  formError?: string;
  /** The Filament was saved. */
  saved?: boolean;
};

const colorHexPattern = /^#[0-9a-f]{6}$/;

/** Parses a color code into lower case ("#FF0000" → "#ff0000"), or returns null. */
export function parseColorHex(input: string): string | null {
  const normalized = input.trim().toLowerCase();
  return colorHexPattern.test(normalized) ? normalized : null;
}
