import { describe, expect, it } from "vitest";
import { parseWeight, toWeightInput } from "./weight";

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

  it("rejects weights of more than 6 whole digits", () => {
    expect(parseWeight("1000000")).toBeNull();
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
