// What the Print dialogs and their Server Actions share. The form parses its inputs
// with the same functions as the server, so the live cost matches the saved one.

export const saveFailedMessage =
  "Nie udało się zapisać wydruku. Spróbuj ponownie.";
export const deleteFailedMessage =
  "Nie udało się usunąć wydruku. Spróbuj ponownie.";
export const printNotFoundMessage = "Ten wydruk już nie istnieje.";

export type PrintFormState = {
  fieldErrors?: {
    name?: string[];
    image?: string[];
    filamentId?: string[];
    quantity?: string[];
    filamentUsed?: string[];
    duration?: string[];
    printedAt?: string[];
    notes?: string[];
  };
  /** A failure that concerns no single field. */
  formError?: string;
  /** The Print was saved. */
  saved?: boolean;
};

// The limit of 6 whole digits keeps costs within safe integers.
const weightPattern = /^\d{1,6}(?:[.,]\d{1,2})?$/;
const wholeNumberPattern = /^\d{1,6}$/;
const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a weight in grams ("42", "42,37", "42.37"). Returns null for zero,
 * more than 2 decimal places, or malformed input.
 */
export function parseWeight(input: string): number | null {
  const normalized = withoutSpaces(input);
  if (!weightPattern.test(normalized)) return null;
  return Number(normalized.replace(",", ".")) || null;
}

/** Writes a weight in grams as the form shows it, e.g. 42.37 → "42,37". */
export function toWeightInput(grams: number): string {
  return String(grams).replace(".", ",");
}

/** Parses a whole number of pieces. Returns null for zero or malformed input. */
export function parseQuantity(input: string): number | null {
  return parseWholeNumber(input) || null;
}

/**
 * Parses hours and minutes into minutes; a blank one counts as zero. Returns
 * null when the total is zero or either is malformed.
 */
export function parseDuration(hours: string, minutes: string): number | null {
  const wholeHours = parseWholeNumber(hours.trim() || "0");
  const wholeMinutes = parseWholeNumber(minutes.trim() || "0");
  if (wholeHours === null || wholeMinutes === null) return null;
  return wholeHours * 60 + wholeMinutes || null;
}

/**
 * Parses the value of a date input ("2026-12-28") into the start of that day in
 * local time. Returns null for malformed or impossible dates.
 */
export function parseDate(input: string): Date | null {
  const match = datePattern.exec(input);
  if (!match) return null;

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );
  // An impossible date, such as 30 February, rolls over to another one.
  return toDateInput(date) === input ? date : null;
}

/** Writes the local date as the value of a date input, e.g. "2026-12-28". */
export function toDateInput(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseWholeNumber(input: string): number | null {
  const normalized = withoutSpaces(input);
  return wholeNumberPattern.test(normalized) ? Number(normalized) : null;
}

/** Drops spaces, including those that group thousands. */
function withoutSpaces(input: string): string {
  return input.replace(/\s/g, "");
}
