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

/** The highest accepted price of a Spool, a kilogram, or a Component's unit, in grosze. */
const maxEnteredPrice = 999_999;

/** Says which prices `parseEnteredPrice` accepts. */
export const invalidPriceMessage =
  "Podaj cenę od 0 do 9 999,99 zł, najwyżej 2 miejsca po przecinku.";

/**
 * Parses a Catalog Price or Price Override into grosze. Returns null for
 * malformed or too high ones.
 */
export function parseEnteredPrice(input: string): number | null {
  const price = parsePrice(input);
  return price !== null && price <= maxEnteredPrice ? price : null;
}

/** What filament costs: `price` grosze for `priceBasis` grams. */
export type FilamentPrice = { price: number; priceBasis: number };

/** The filament price that a Price Override in grosze per kilogram stands for. */
export function pricePerKilogram(price: number): FilamentPrice {
  return { price, priceBasis: 1000 };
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

/** Writes an amount in grosze as a price input shows it, e.g. 123456 → "1234,56". */
export function toPriceInput(amount: number): string {
  assertInteger(amount, "amount");
  return (amount / 100).toFixed(2).replace(".", ",");
}

/** Price per gram in grosze (may be fractional), e.g. 8900 for 1000 g → 8.9. */
export function pricePerGram(price: number, priceBasis: number): number {
  assertNonNegative(price, "price");
  assertPositive(priceBasis, "priceBasis");
  return price / priceBasis;
}

/**
 * Formats a filament price per kilogram for display, rounded half up to a whole
 * grosz, e.g. 8490 for 850 g → "99,88 zł/kg".
 */
export function formatPricePerKilogram(
  price: number,
  priceBasis: number
): string {
  const exact = pricePerGram(price, priceBasis) * 1000;
  return `${formatPrice(roundHalfUp(exact))}/kg`;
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
}: FilamentPrice & { filamentUsed: number; quantity: number }): number {
  assertPositive(filamentUsed, "filamentUsed");
  assertPositiveInteger(quantity, "quantity");
  const exact = filamentUsed * quantity * pricePerGram(price, priceBasis);
  return roundHalfUp(exact);
}

/**
 * Cost of a Component Usage in grosze: `quantity × unitPrice`, rounded half up
 * once to a whole grosz. The quantity has at most 2 decimal places.
 */
export function calculateUsageCost({
  quantity,
  unitPrice,
}: {
  quantity: number;
  unitPrice: number;
}): number {
  assertPositive(quantity, "quantity");
  assertNonNegative(unitPrice, "unitPrice");
  assertInteger(unitPrice, "unitPrice");
  // Whole hundredths keep the product exact, also for large costs.
  const hundredths = Math.round(quantity * 100);
  if (hundredths / 100 !== quantity) {
    throw new RangeError("quantity must have at most 2 decimal places");
  }
  return Math.round((hundredths * unitPrice) / 100);
}

/** Sums amounts in grosze, e.g. the print costs of a product. */
export function sumCosts(costs: readonly number[]): number {
  return costs.reduce((total, cost) => {
    assertInteger(cost, "cost");
    return total + cost;
  }, 0);
}

function roundHalfUp(amount: number): number {
  // Trim floating-point noise (e.g. 0.49999999997) before rounding.
  return Math.round(Number(amount.toFixed(6)));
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
