// What the Component dialogs and their Server Actions share.

export const saveFailedMessage =
  "Nie udało się zapisać komponentu. Spróbuj ponownie.";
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
  };
  /** A failure that concerns no single field. */
  formError?: string;
  /** The Component was saved. */
  saved?: boolean;
};
