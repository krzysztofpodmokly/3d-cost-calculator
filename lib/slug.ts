/**
 * Turns a product name into a URL segment, e.g. "Kawiarnia Żółw" → "kawiarnia-zolw".
 * Falls back to "product" when the name has no usable characters.
 */
export function slugify(name: string): string {
  const slug = name
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "product";
}

/**
 * Returns `base`, or the first free `base-2`, `base-3`, ... not in `taken`.
 */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix++;
  return `${base}-${suffix}`;
}
