// What the Product dialogs and their Server Actions share.

export const imageTooLargeMessage = "Zdjęcie może mieć najwyżej 10 MB.";
export const saveFailedMessage =
  "Nie udało się zapisać produktu. Spróbuj ponownie.";
export const deleteFailedMessage =
  "Nie udało się usunąć produktu. Spróbuj ponownie.";

export type ProductFormState = {
  fieldErrors?: { name?: string[]; description?: string[]; image?: string[] };
  /** A failure that concerns no single field. */
  formError?: string;
  /** The Product was saved and its address did not change. */
  saved?: boolean;
};
