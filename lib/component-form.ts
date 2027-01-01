// What the Component dialogs and their Server Actions share.

import type { ComponentSpecName } from "@/lib/component-specs";

export const saveFailedMessage =
  "Nie udało się zapisać komponentu. Spróbuj ponownie.";
export const archiveFailedMessage =
  "Nie udało się zarchiwizować komponentu. Spróbuj ponownie.";
export const restoreFailedMessage =
  "Nie udało się przywrócić komponentu. Spróbuj ponownie.";
export const deleteFailedMessage =
  "Nie udało się usunąć komponentu. Spróbuj ponownie.";
export const componentUsedMessage =
  "Tego komponentu używa już produkt, więc nie można go usunąć. Możesz go zarchiwizować.";
export const componentNotFoundMessage = "Ten komponent już nie istnieje.";

export type ComponentFormState = {
  fieldErrors?: {
    name?: string[];
    category?: string[];
    unit?: string[];
    unitPrice?: string[];
    image?: string[];
    supplier?: string[];
    url?: string[];
    notes?: string[];
  } & { [name in ComponentSpecName]?: string[] };
  /** A failure that concerns no single field. */
  formError?: string;
  /** The Component was saved. */
  saved?: boolean;
};
