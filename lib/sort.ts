export type SortDirection = "ascending" | "descending";

/**
 * What a row can be sorted by; null, undefined, and "" count as empty. The
 * other values of one column must all be of the same type. A list of texts sorts
 * by the first one, then by the next ones; all lists must be equally long.
 */
export type SortValue =
  string | readonly string[] | number | Date | null | undefined;

/**
 * Polish alphabetical order, with numbers inside text ordered by their value.
 * SQLite would sort Polish letters after "z" and capitals before the rest.
 */
export const textCollator = new Intl.Collator("pl", { numeric: true });

function isEmpty(value: SortValue): value is null | undefined | "" {
  return value === null || value === undefined || value === "";
}

function compare(a: NonNullable<SortValue>, b: NonNullable<SortValue>) {
  if (typeof a === "string" && typeof b === "string") {
    return textCollator.compare(a, b);
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    for (const [index, text] of a.entries()) {
      const order = textCollator.compare(text, b[index]);
      if (order !== 0) return order;
    }
    return 0;
  }
  return Number(a) - Number(b);
}

/**
 * Returns the rows sorted by the value read from each. Empty values come last
 * in both directions, and rows with equal values keep their given order.
 */
export function sortRows<Row>(
  rows: readonly Row[],
  valueOf: (row: Row) => SortValue,
  direction: SortDirection
): Row[] {
  const sign = direction === "ascending" ? 1 : -1;
  return [...rows].sort((rowA, rowB) => {
    const a = valueOf(rowA);
    const b = valueOf(rowB);
    if (isEmpty(a) || isEmpty(b))
      return Number(isEmpty(a)) - Number(isEmpty(b));
    return sign * compare(a, b);
  });
}
