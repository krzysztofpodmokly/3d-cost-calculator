// Weights in grams as forms take them, for both Prints and Spools.

const weightPattern = /^\d{1,6}(?:[.,]\d{1,2})?$/;

/** Says which weights `parseWeight` accepts. */
export const invalidWeightMessage =
  "Podaj wagę od 0,01 do 999 999,99 g, najwyżej 2 miejsca po przecinku.";

/**
 * Parses a weight in grams ("42", "42,37", "42.37"). Returns null for zero,
 * more than 2 decimal places, or malformed input.
 */
export function parseWeight(input: string): number | null {
  const normalized = input.replace(/\s/g, "");
  if (!weightPattern.test(normalized)) return null;
  return Number(normalized.replace(",", ".")) || null;
}

/** Writes a weight in grams as the form shows it, e.g. 42.37 → "42,37". */
export function toWeightInput(grams: number): string {
  return String(grams).replace(".", ",");
}
