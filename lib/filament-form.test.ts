import { describe, expect, it } from "vitest";
import { parseColorHex } from "./filament-form";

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
