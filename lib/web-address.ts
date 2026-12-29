// Validates links to stores for the Server Actions of the Catalog.

import { z } from "zod";

const invalidUrl = "Podaj pełny adres zaczynający się od http:// lub https://.";

/** An optional `http` or `https` address; a blank one becomes null. */
export const optionalWebAddressSchema = z
  .string(invalidUrl)
  .trim()
  .refine((url) => !url || isWebAddress(url), invalidUrl)
  .transform((url) => url || null);

/** The prefix is checked too, as `URL` also accepts "https:example.com". */
function isWebAddress(url: string): boolean {
  return /^https?:\/\//i.test(url) && URL.canParse(url);
}
