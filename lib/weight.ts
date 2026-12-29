// Weights in grams as forms take them, for both Prints and Spools.

import { parsePositiveDecimal, toDecimalInput } from "@/lib/decimal-input";

/** Says which weights `parseWeight` accepts. */
export const invalidWeightMessage =
  "Podaj wagę od 0,01 do 999 999,99 g, najwyżej 2 miejsca po przecinku.";

/**
 * Parses a weight in grams ("42", "42,37", "42.37"). Returns null for zero,
 * more than 2 decimal places, or malformed input.
 */
export function parseWeight(input: string): number | null {
  return parsePositiveDecimal(input);
}

/** Writes a weight in grams as the form shows it, e.g. 42.37 → "42,37". */
export function toWeightInput(grams: number): string {
  return toDecimalInput(grams);
}
