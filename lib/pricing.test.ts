import { describe, expect, it } from "vitest";
import {
  calculatePrintCost,
  formatPrice,
  parsePrice,
  pricePerGram,
  sumCosts,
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
  it("matches the documented example: 42 g of an 89 zł / 1000 g spool", () => {
    // 42 × 8.9 = 373.8 grosze → 374 grosze (3,74 zł)
    expect(calculatePrintCost(42, 8900, 1000)).toBe(374);
  });

  it("handles fractional grams from the slicer", () => {
    // 42.37 × 8.9 = 377.093 → 377
    expect(calculatePrintCost(42.37, 8900, 1000)).toBe(377);
  });

  it("uses the snapshot basis weight, not 1000 g", () => {
    // 42 × 7900 / 750 = 442.4 → 442
    expect(calculatePrintCost(42, 7900, 750)).toBe(442);
  });

  it("rounds exact halves up despite floating-point noise", () => {
    // 1.005 × (1000 / 10) is 100.49999999999999 in float math; must round to 101
    expect(calculatePrintCost(0.5, 1, 1)).toBe(1);
    expect(calculatePrintCost(100.5, 100, 100)).toBe(101);
    expect(calculatePrintCost(1.005, 1000, 10)).toBe(101);
  });

  it("allows a free filament", () => {
    expect(calculatePrintCost(42, 0, 1000)).toBe(0);
  });

  it("rejects non-positive filament usage and invalid prices", () => {
    expect(() => calculatePrintCost(0, 8900, 1000)).toThrow(RangeError);
    expect(() => calculatePrintCost(-1, 8900, 1000)).toThrow(RangeError);
    expect(() => calculatePrintCost(42, -1, 1000)).toThrow(RangeError);
    expect(() => calculatePrintCost(42, 8900, 0)).toThrow(RangeError);
    expect(() => calculatePrintCost(Number.NaN, 8900, 1000)).toThrow(
      RangeError
    );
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
