import { describe, expect, it } from "vitest";
import { parseUsageQuantity } from "./component-usage-form";

describe("parseUsageQuantity", () => {
  it.each([
    ["3", "pcs", 3],
    [" 1 200 ", "pcs", 1200],
    ["2,5", "m", 2.5],
    ["0.01", "kg", 0.01],
    ["999999,99", "ml", 999999.99],
  ] as const)("parses %j of %s as %d", (input, unit, expected) => {
    expect(parseUsageQuantity(input, unit)).toBe(expected);
  });

  it.each([
    ["2,5", "pcs"],
    ["0", "pcs"],
    ["-1", "pcs"],
    ["1000000", "pcs"],
    ["", "m"],
    ["abc", "m"],
    ["0,00", "m"],
    ["-2,5", "m"],
    ["2,555", "m"],
    ["1e3", "m"],
    ["1000000", "m"],
  ] as const)("rejects %j of %s", (input, unit) => {
    expect(parseUsageQuantity(input, unit)).toBeNull();
  });
});
