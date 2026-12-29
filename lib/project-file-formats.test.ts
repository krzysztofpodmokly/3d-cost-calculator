import { describe, expect, it } from "vitest";
import {
  findContentProblem,
  projectFileFormatOf,
} from "./project-file-formats";

const threeMf = Buffer.from("PK\x03\x04[Content_Types].xml", "latin1");
const asciiStl = Buffer.from(
  "solid neon\n  facet normal 0 0 1\n    outer loop\nendsolid neon\n"
);

/** A binary STL; its header is free text, so it may even start with "solid". */
function binaryStl(header: string, triangles = 2) {
  const file = Buffer.alloc(84 + triangles * 50);
  file.write(header);
  file.writeUInt32LE(triangles, 80);
  return file;
}

function problemOf(name: string, content: Uint8Array) {
  const format = projectFileFormatOf(name);
  return findContentProblem(format!, content, content.byteLength)?.message;
}

describe("projectFileFormatOf", () => {
  it.each([
    ["Neon Róża v2.3mf", "3mf"],
    ["NEON.3MF", "3mf"],
    ["neon.v2.Stl", "stl"],
  ])("finds the format of %j", (name, extension) => {
    expect(projectFileFormatOf(name)?.extension).toBe(extension);
  });

  it.each(["", "3mf", "neon", "neon.glb", "neon.3mf.zip", "neon.stl "])(
    "finds no format for %j",
    (name) => {
      expect(projectFileFormatOf(name)).toBeUndefined();
    }
  );
});

describe("findContentProblem", () => {
  it.each([
    ["a 3MF", "neon.3mf", threeMf],
    ["a text STL", "neon.stl", asciiStl],
    ["an uppercase text STL", "neon.stl", Buffer.from("SOLID\nFACET NORMAL")],
    [
      "a text STL without triangles",
      "neon.stl",
      Buffer.from("solid\nendsolid"),
    ],
    ["a binary STL", "neon.stl", binaryStl("Exported by a CAD")],
    ["a binary STL starting with solid", "neon.stl", binaryStl("solid neon")],
  ])("accepts %s", (_label, name, content) => {
    expect(problemOf(name, content)).toBeUndefined();
  });

  it.each([
    ["an STL named .3mf", "neon.3mf", asciiStl],
    ["a 3MF named .stl", "neon.stl", threeMf],
    ["a cut off binary STL", "neon.stl", binaryStl("solid neon").subarray(1)],
    ["a binary STL that is too short", "neon.stl", Buffer.alloc(83)],
    ["a text that only starts like an STL", "neon.stl", Buffer.from("solid")],
  ])("refuses %s", (_label, name, content) => {
    expect(problemOf(name, content)).toBe(
      "Zawartość pliku nie pasuje do jego rozszerzenia. Wybierz prawidłowy plik 3MF lub STL."
    );
  });

  it("refuses an empty file", () => {
    expect(problemOf("neon.stl", new Uint8Array())).toBe(
      "Ten plik jest pusty."
    );
  });

  it("accepts 100 MB and refuses one byte more", () => {
    const format = projectFileFormatOf("neon.3mf")!;
    expect(findContentProblem(format, threeMf, 104_857_600)).toBeUndefined();
    expect(findContentProblem(format, threeMf, 104_857_601)?.message).toBe(
      "Plik projektu może mieć najwyżej 100 MB."
    );
  });
});
