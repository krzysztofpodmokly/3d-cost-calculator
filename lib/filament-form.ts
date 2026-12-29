// What the Filament dialogs and their Server Actions share. The form parses its inputs
// with the same functions as the server, so its previews match what gets saved.

import { parsePrice } from "@/lib/pricing";

export const saveFailedMessage =
  "Nie udało się zapisać filamentu. Spróbuj ponownie.";
export const archiveFailedMessage =
  "Nie udało się zarchiwizować filamentu. Spróbuj ponownie.";
export const restoreFailedMessage =
  "Nie udało się przywrócić filamentu. Spróbuj ponownie.";
export const deleteFailedMessage =
  "Nie udało się usunąć filamentu. Spróbuj ponownie.";
export const filamentUsedMessage =
  "Tego filamentu używa już wydruk, więc nie można go usunąć. Możesz go zarchiwizować.";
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

/** The highest accepted Spool price, in grosze. */
const maxSpoolPrice = 999_999;
const colorHexPattern = /^#[0-9a-f]{6}$/;

/** Parses a Spool price into grosze. Returns null for malformed or too high ones. */
export function parseSpoolPrice(input: string): number | null {
  const price = parsePrice(input);
  return price !== null && price <= maxSpoolPrice ? price : null;
}

/** Parses a color code into lower case ("#FF0000" → "#ff0000"), or returns null. */
export function parseColorHex(input: string): string | null {
  const normalized = input.trim().toLowerCase();
  return colorHexPattern.test(normalized) ? normalized : null;
}
