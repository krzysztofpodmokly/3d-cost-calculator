import { describe, expect, it } from "vitest";
import {
  calculatePrintCost,
  calculateUsageCost,
  formatPrice,
  formatPricePerKilogram,
  parseEnteredPrice,
  parsePrice,
  pricePerGram,
  sumCosts,
  toPriceInput,
} from "./pricing";

describe("parsePrice", () => {
  it.each([
    ["89", 8900],
    ["89,00", 8900],
    ["89.5", 8950],
    ["89,05", 8905],
    ["0,99", 99],
    ["0", 0],
    [" 1 234,56 ", 123456],
    ["1 234,56", 123456],
  ])("parses %j as %i grosze", (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });

  it.each(["", "abc", "-5", "89,999", "89,", ",50", "1.234,56"])(
    "rejects %j",
    (input) => {
      expect(parsePrice(input)).toBeNull();
    }
  );
});

describe("formatPrice", () => {
  it("formats grosze as złoty with two decimals", () => {
    expect(formatPrice(8900)).toBe("89,00 zł");
    expect(formatPrice(374)).toBe("3,74 zł");
    expect(formatPrice(5)).toBe("0,05 zł");
    expect(formatPrice(0)).toBe("0,00 zł");
  });

  it("groups thousands with a non-breaking space", () => {
    expect(formatPrice(1234567)).toBe("12 345,67 zł");
  });

  it("rejects fractional grosze", () => {
    expect(() => formatPrice(1.5)).toThrow(RangeError);
  });
});

describe("toPriceInput", () => {
  it.each([
    [8900, "89,00"],
    [5, "0,05"],
    [0, "0,00"],
    [123456, "1234,56"],
  ])("writes %d grosze as %j", (amount, expected) => {
    expect(toPriceInput(amount)).toBe(expected);
  });
});

describe("pricePerGram", () => {
  it("divides price by the basis weight", () => {
    expect(pricePerGram(8900, 1000)).toBeCloseTo(8.9);
    expect(pricePerGram(7900, 750)).toBeCloseTo(10.5333, 4);
  });

  it("rejects a non-positive basis and negative price", () => {
    expect(() => pricePerGram(8900, 0)).toThrow(RangeError);
    expect(() => pricePerGram(-1, 1000)).toThrow(RangeError);
  });
});

describe("calculatePrintCost", () => {
  const printCost = (
    filamentUsed: number,
    price: number,
    priceBasis: number,
    quantity = 1
  ) => calculatePrintCost({ filamentUsed, quantity, price, priceBasis });

  it("multiplies by quantity before rounding once", () => {
    // 42 × 8.9 = 373.8 → 374 for one, 1495.2 → 1495 for four (not 4 × 374)
    expect(printCost(42, 8900, 1000, 4)).toBe(1495);
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects quantity %s", (quantity) => {
    expect(() => printCost(42, 8900, 1000, quantity)).toThrow(RangeError);
  });

  it("matches the documented example: 42 g of an 89 zł / 1000 g spool", () => {
    // 42 × 8.9 = 373.8 grosze → 374 grosze (3,74 zł)
    expect(printCost(42, 8900, 1000)).toBe(374);
  });

  it("handles fractional grams from the slicer", () => {
    // 42.37 × 8.9 = 377.093 → 377
    expect(printCost(42.37, 8900, 1000)).toBe(377);
  });

  it("uses the snapshot basis weight, not 1000 g", () => {
    // 42 × 7900 / 750 = 442.4 → 442
    expect(printCost(42, 7900, 750)).toBe(442);
  });

  it("rounds exact halves up despite floating-point noise", () => {
    // 1.005 × (1000 / 10) is 100.49999999999999 in float math; must round to 101
    expect(printCost(0.5, 1, 1)).toBe(1);
    expect(printCost(100.5, 100, 100)).toBe(101);
    expect(printCost(1.005, 1000, 10)).toBe(101);
  });

  it("allows a free filament", () => {
    expect(printCost(42, 0, 1000)).toBe(0);
  });

  it("rejects non-positive filament usage and invalid prices", () => {
    expect(() => printCost(0, 8900, 1000)).toThrow(RangeError);
    expect(() => printCost(-1, 8900, 1000)).toThrow(RangeError);
    expect(() => printCost(42, -1, 1000)).toThrow(RangeError);
    expect(() => printCost(42, 8900, 0)).toThrow(RangeError);
    expect(() => printCost(Number.NaN, 8900, 1000)).toThrow(RangeError);
  });
});

describe("calculateUsageCost", () => {
  it.each([
    [3, 219, 657],
    [2.5, 2490, 6225],
    // 0.33 × 2490 = 821.7
    [0.33, 2490, 822],
    // 0.1 × 4 = 0.4
    [0.1, 4, 0],
    [2.5, 0, 0],
  ])("costs %d units at %d grosze as %d", (quantity, unitPrice, expected) => {
    expect(calculateUsageCost({ quantity, unitPrice })).toBe(expected);
  });

  it("rounds exact halves up despite floating-point noise", () => {
    // 1.15 × 50 is 57.49999999999999 in float math
    expect(calculateUsageCost({ quantity: 1.15, unitPrice: 50 })).toBe(58);
    // 999 999.5 × 999 999 = 999 998 500 000.5
    expect(calculateUsageCost({ quantity: 999999.5, unitPrice: 999999 })).toBe(
      999998500001
    );
  });

  it.each([
    [0, 219],
    [-1, 219],
    [0.125, 219],
    [Number.NaN, 219],
    [1, -1],
    [1, 2.5],
  ])("rejects %d units at %d grosze", (quantity, unitPrice) => {
    expect(() => calculateUsageCost({ quantity, unitPrice })).toThrow(
      RangeError
    );
  });
});

describe("parseEnteredPrice", () => {
  it.each([
    ["0", 0],
    ["89,5", 8950],
    ["9 999.99", 999999],
  ])("parses %j as %d grosze", (input, expected) => {
    expect(parseEnteredPrice(input)).toBe(expected);
  });

  it.each(["", "-1", "abc", "89,999", "10000"])("rejects %j", (input) => {
    expect(parseEnteredPrice(input)).toBeNull();
  });
});

describe("formatPricePerKilogram", () => {
  it.each([
    [8900, 1000, "89,00 zł/kg"],
    [7900, 750, "105,33 zł/kg"],
    // 8490 / 850 × 1000 = 9988.235…
    [8490, 850, "99,88 zł/kg"],
    [0, 1000, "0,00 zł/kg"],
  ])("formats %d grosze for %d g as %j", (price, priceBasis, expected) => {
    expect(formatPricePerKilogram(price, priceBasis)).toBe(expected);
  });
});

describe("sumCosts", () => {
  it("sums rounded print costs so the breakdown matches the total", () => {
    expect(sumCosts([377, 1215, 88])).toBe(1680);
  });

  it("returns 0 for no costs", () => {
    expect(sumCosts([])).toBe(0);
  });

  it("rejects fractional amounts", () => {
    expect(() => sumCosts([1, 2.5])).toThrow(RangeError);
  });
});
