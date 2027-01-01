// What the Component Usage dialogs and their Server Actions share. The form parses
// its inputs with the same functions as the server, so the live cost matches the
// saved one.

import type { ComponentUnit } from "@/db/schema";
import { parsePositiveDecimal } from "@/lib/decimal-input";
import { parseQuantity } from "@/lib/print-form";

export const saveFailedMessage =
  "Nie udało się zapisać komponentu w produkcie. Spróbuj ponownie.";
export const deleteFailedMessage =
  "Nie udało się usunąć komponentu z produktu. Spróbuj ponownie.";
export const costTooLargeMessage =
  "Koszt komponentu jest zbyt duży, aby go zapisać. Zmniejsz ilość.";
export const priceChangedMessage =
  "Cena lub jednostka tego komponentu zmieniła się w katalogu. Sprawdź nowy koszt i zapisz ponownie.";
export const usageNotFoundMessage =
  "Tego komponentu nie ma już w produkcie. Odśwież stronę.";

export type ComponentUsageFormState = {
  fieldErrors?: { componentId?: string[]; quantity?: string[] };
  /** A failure that concerns no single field. */
  formError?: string;
  /** The Component Usage was saved. */
  saved?: boolean;
};

/**
 * Parses a quantity in the given unit: whole for pieces, otherwise with at most
 * 2 decimal places. Returns null for zero or malformed input.
 */
export function parseUsageQuantity(
  input: string,
  unit: ComponentUnit
): number | null {
  return unit === "pcs" ? parseQuantity(input) : parsePositiveDecimal(input);
}

/** Says which quantities `parseUsageQuantity` accepts. */
export function invalidQuantityMessage(unit: ComponentUnit): string {
  return unit === "pcs"
    ? "Podaj liczbę całkowitą od 1 do 999 999."
    : "Podaj ilość od 0,01 do 999 999,99, najwyżej 2 miejsca po przecinku.";
}
