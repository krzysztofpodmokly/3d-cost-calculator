// The single place for price arithmetic. Money amounts are integers in grosze
// (1/100 PLN); nothing outside this module converts between grosze and złoty.

const priceInputPattern = /^(\d+)(?:[.,](\d{1,2}))?$/;

/**
 * Parses a user-entered price in złoty ("89", "89,5", "89.50", "1 234,56")
 * into grosze. Returns null for empty, negative, or malformed input.
 */
export function parsePrice(input: string): number | null {
  const normalized = input.replace(/[\s ]/g, "");
  const match = priceInputPattern.exec(normalized);
  if (!match) return null;

  const zloty = Number(match[1]);
  const grosze = Number((match[2] ?? "").padEnd(2, "0"));
  return zloty * 100 + grosze;
}

const priceFormatter = new Intl.NumberFormat("pl-PL", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats an amount in grosze for display, e.g. 8900 → "89,00 zł". */
export function formatPrice(amount: number): string {
  assertInteger(amount, "amount");
  return `${priceFormatter.format(amount / 100)} zł`;
}

/** Price per gram in grosze (may be fractional), e.g. 8900 for 1000 g → 8.9. */
export function pricePerGram(price: number, priceBasis: number): number {
  assertNonNegative(price, "price");
  assertPositive(priceBasis, "priceBasis");
  return price / priceBasis;
}

/**
 * Filament cost of a print in grosze:
 * `filamentUsed × quantity × price / priceBasis`, rounded half up to a whole
 * grosz. `filamentUsed` is grams per piece. Rounding happens only here, once,
 * so the cost of one piece times the quantity may differ by a few grosze.
 */
export function calculatePrintCost({
  filamentUsed,
  quantity,
  price,
  priceBasis,
}: {
  filamentUsed: number;
  quantity: number;
  price: number;
  priceBasis: number;
}): number {
  assertPositive(filamentUsed, "filamentUsed");
  assertPositiveInteger(quantity, "quantity");
  const exact = filamentUsed * quantity * pricePerGram(price, priceBasis);
  // Trim floating-point noise (e.g. 0.49999999997) before rounding half up.
  return Math.round(Number(exact.toFixed(6)));
}

/** Sums amounts in grosze, e.g. the print costs of a product. */
export function sumCosts(costs: readonly number[]): number {
  return costs.reduce((total, cost) => {
    assertInteger(cost, "cost");
    return total + cost;
  }, 0);
}

function assertInteger(value: number, name: string) {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${name} must be an integer amount in grosze`);
  }
}

function assertPositiveInteger(value: number, name: string) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer`);
  }
}

function assertNonNegative(value: number, name: string) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative number`);
  }
}

function assertPositive(value: number, name: string) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive number`);
  }
}
