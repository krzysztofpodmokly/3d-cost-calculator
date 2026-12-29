import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDuration,
  formatFileSize,
  formatLength,
  formatMaterial,
  formatPrintCount,
  formatProductCount,
  formatQuantity,
  formatUnitPrice,
  formatWeight,
} from "./format";

describe("formatWeight", () => {
  it.each([
    [0, "0 g"],
    [8.2, "8,2 g"],
    [42.37, "42,37 g"],
    [1000, "1000 g"],
    [12345.5, "12\u00a0345,5 g"],
  ])("formats %d grams as %j", (grams, expected) => {
    expect(formatWeight(grams)).toBe(expected);
  });

  it("hides floating-point noise from summed weights", () => {
    expect(formatWeight(0.1 + 0.2)).toBe("0,3 g");
  });
});

describe("formatLength", () => {
  it.each([
    [5, "5 mm"],
    [42.374, "42,37 mm"],
    [12.000001, "12 mm"],
  ])("formats %d millimetres as %j", (millimetres, expected) => {
    expect(formatLength(millimetres)).toBe(expected);
  });
});

describe("formatFileSize", () => {
  it.each([
    [1, "1 B"],
    [1023, "1023 B"],
    [1024, "1 KB"],
    [1536, "1,5 KB"],
    [1_992_583, "1,9 MB"],
    [104_857_600, "100 MB"],
  ])("formats %d bytes as %j", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0 min"],
    [59, "59 min"],
    [60, "1 godz."],
    [310, "5 godz. 10 min"],
    [1505, "25 godz. 5 min"],
  ])("formats %d minutes as %j", (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe("formatDate", () => {
  it("writes the month in Polish and leaves the time out", () => {
    expect(formatDate(new Date(2026, 11, 28, 23, 59))).toBe("28 grudnia 2026");
    expect(formatDate(new Date(2026, 0, 5))).toBe("5 stycznia 2026");
  });
});

describe("formatPrintCount", () => {
  it.each([
    [0, "0 wydruków"],
    [1, "1 wydruk"],
    [2, "2 wydruki"],
    [5, "5 wydruków"],
    [12, "12 wydruków"],
    [22, "22 wydruki"],
  ])("formats %d as %j", (count, expected) => {
    expect(formatPrintCount(count)).toBe(expected);
  });
});

describe("formatMaterial", () => {
  it("translates Other and keeps plastic names", () => {
    expect(formatMaterial("Other")).toBe("Inny");
    expect(formatMaterial("PETG")).toBe("PETG");
  });
});

describe("formatUnitPrice", () => {
  it.each([
    [2490, "m", "24,90 zł/m"],
    [219, "pcs", "2,19 zł/szt."],
  ] as const)("formats %d grosze per %s as %j", (price, unit, expected) => {
    expect(formatUnitPrice(price, unit)).toBe(expected);
  });
});

describe("formatQuantity", () => {
  it.each([
    [2.5, "m", "2,5 m"],
    [3, "pcs", "3 szt."],
    [12345, "g", "12\u00a0345 g"],
  ] as const)("formats %d of %s as %j", (quantity, unit, expected) => {
    expect(formatQuantity(quantity, unit)).toBe(expected);
  });
});

describe("formatProductCount", () => {
  it.each([
    [0, "0 produktów"],
    [1, "1 produkt"],
    [2, "2 produkty"],
    [5, "5 produktów"],
    [22, "22 produkty"],
  ])("formats %d as %j", (count, expected) => {
    expect(formatProductCount(count)).toBe(expected);
  });
});
