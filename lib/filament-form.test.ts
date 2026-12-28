import { describe, expect, it } from "vitest";
import { parseColorHex, parseSpoolPrice } from "./filament-form";

describe("parseSpoolPrice", () => {
  it.each([
    ["0", 0],
    ["89,5", 8950],
    ["9 999.99", 999999],
  ])("parses %j as %d grosze", (input, expected) => {
    expect(parseSpoolPrice(input)).toBe(expected);
  });

  it.each(["", "-1", "abc", "89,999", "10000"])("rejects %j", (input) => {
    expect(parseSpoolPrice(input)).toBeNull();
  });
});

describe("parseColorHex", () => {
  it("writes the code in lower case", () => {
    expect(parseColorHex(" #FF8800 ")).toBe("#ff8800");
  });

  it.each(["", "ff8800", "#fff", "#ff88000", "#gg0000", "red"])(
    "rejects %j",
    (input) => {
      expect(parseColorHex(input)).toBeNull();
    }
  );
});
