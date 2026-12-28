import { describe, expect, it } from "vitest";
import {
  parseDate,
  parseDuration,
  parseQuantity,
  parseWeight,
  toDateInput,
  toWeightInput,
} from "./print-form";

describe("parseWeight", () => {
  it.each([
    ["42", 42],
    ["42,37", 42.37],
    ["42.37", 42.37],
    ["0,01", 0.01],
    ["8,5", 8.5],
    [" 1 234,5 ", 1234.5],
    ["999999,99", 999999.99],
  ])("parses %j as %d grams", (input, expected) => {
    expect(parseWeight(input)).toBe(expected);
  });

  it.each(["", "abc", "0", "0,00", "-5", "42,375", "42,", ",5", "1e3"])(
    "rejects %j",
    (input) => {
      expect(parseWeight(input)).toBeNull();
    }
  );

  it("rejects weights too large to cost exactly", () => {
    expect(parseWeight("1000000")).toBeNull();
  });
});

describe("parseQuantity", () => {
  it.each([
    ["1", 1],
    [" 12 ", 12],
    ["1 000", 1000],
    ["999999", 999999],
  ])("parses %j as %d", (input, expected) => {
    expect(parseQuantity(input)).toBe(expected);
  });

  it.each(["", "0", "-1", "1,5", "2.0", "abc", "1000000"])(
    "rejects %j",
    (input) => {
      expect(parseQuantity(input)).toBeNull();
    }
  );
});

describe("parseDuration", () => {
  it.each([
    ["5", "10", 310],
    ["0", "1", 1],
    ["2", "", 120],
    ["", "45", 45],
    [" 1 ", " 5 ", 65],
    ["", "90", 90],
  ])("parses %j h and %j min as %d minutes", (hours, minutes, expected) => {
    expect(parseDuration(hours, minutes)).toBe(expected);
  });

  it.each([
    ["", ""],
    ["0", "0"],
    ["-1", "90"],
    ["1,5", "0"],
    ["1", "abc"],
  ])("rejects %j h and %j min", (hours, minutes) => {
    expect(parseDuration(hours, minutes)).toBeNull();
  });
});

describe("parseDate", () => {
  it("reads the value of a date input as the start of that day", () => {
    expect(parseDate("2026-12-28")).toEqual(new Date(2026, 11, 28));
    expect(parseDate("2028-02-29")).toEqual(new Date(2028, 1, 29));
  });

  it.each(["", "28.12.2026", "2026-02-30", "2026-13-01", "0026-01-01"])(
    "rejects %j",
    (input) => {
      expect(parseDate(input)).toBeNull();
    }
  );
});

describe("toDateInput", () => {
  it("writes the local date, whatever the time", () => {
    expect(toDateInput(new Date(2026, 0, 5, 0, 0))).toBe("2026-01-05");
    expect(toDateInput(new Date(2026, 11, 28, 23, 59))).toBe("2026-12-28");
  });
});

describe("toWeightInput", () => {
  it.each([
    [42.37, "42,37"],
    [8.2, "8,2"],
    [0.01, "0,01"],
    [1234, "1234"],
  ])("writes %d grams as %j", (grams, expected) => {
    expect(toWeightInput(grams)).toBe(expected);
  });
});
