import { describe, expect, it } from "vitest";
import { slugify, uniqueSlug } from "./slug";

describe("slugify", () => {
  it.each([
    ["Kawiarnia Żółw", "kawiarnia-zolw"],
    ["Łódź Neon", "lodz-neon"],
    ["Gęślą jaźń", "gesla-jazn"],
    ["  Neon -- Kawa!  ", "neon-kawa"],
    ["Bar 24/7", "bar-24-7"],
  ])("turns %j into %j", (name, expected) => {
    expect(slugify(name)).toBe(expected);
  });

  it("falls back to 'product' when nothing usable remains", () => {
    expect(slugify("!!!")).toBe("product");
    expect(slugify("")).toBe("product");
  });
});

describe("uniqueSlug", () => {
  it("returns the base slug when it is free", () => {
    expect(uniqueSlug("neon", new Set(["other"]))).toBe("neon");
  });

  it("appends the first free numeric suffix", () => {
    expect(uniqueSlug("neon", new Set(["neon"]))).toBe("neon-2");
    expect(uniqueSlug("neon", new Set(["neon", "neon-2", "neon-3"]))).toBe(
      "neon-4"
    );
  });
});
