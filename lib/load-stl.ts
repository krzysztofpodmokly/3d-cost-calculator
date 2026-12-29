import { Group, Mesh } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import type { Model } from "@/lib/model-loader";
import { isBinaryStl } from "@/lib/project-file-formats";

/** Reads a binary or text STL, in millimetres. The whole file is one part. */
export function loadStl(content: ArrayBuffer): Model {
  const geometry = isBinaryStl(new Uint8Array(content), content.byteLength)
    ? new STLLoader().parse(content)
    : parseTextStl(new TextDecoder().decode(content));
  return new Group().add(new Mesh(geometry));
}

/** Throws on damage that the three.js loader would skip, leaving triangles out. */
function parseTextStl(content: string) {
  // The loader needs lowercase keywords, with "solid" at the very beginning.
  const text = content.trimStart().toLowerCase();
  const geometry = new STLLoader().parse(text);
  const facets = text.match(/\bfacet\s+normal\b/g)?.length ?? 0;
  if (geometry.getAttribute("position").count !== facets * 3) {
    throw new Error("Damaged STL: some triangles are incomplete");
  }
  return geometry;
}
