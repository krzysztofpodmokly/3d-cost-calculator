import { describe, expect, it } from "vitest";
import { formatDate, formatDuration, formatWeight } from "./format";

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
