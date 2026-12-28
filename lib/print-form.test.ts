import { describe, expect, it } from "vitest";
import {
  parseDate,
  parseDuration,
  parseQuantity,
  toDateInput,
} from "./print-form";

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
