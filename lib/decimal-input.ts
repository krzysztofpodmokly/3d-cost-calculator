// Positive amounts as forms take them, for weights, Component quantities, and
// Component Specs.

const decimalPattern = /^\d{1,6}(?:[.,]\d{1,2})?$/;

/**
 * Parses an amount ("42", "42,37", "1 234.5"). Returns null for zero, more than
 * 2 decimal places, or malformed input.
 */
export function parsePositiveDecimal(input: string): number | null {
  // Spaces may group thousands.
  const normalized = input.replace(/\s/g, "");
  if (!decimalPattern.test(normalized)) return null;
  return Number(normalized.replace(",", ".")) || null;
}

/** Writes an amount as the form shows it, e.g. 42.37 → "42,37". */
export function toDecimalInput(amount: number): string {
  return String(amount).replace(".", ",");
}
