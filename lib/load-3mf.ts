import { strFromU8, unzipSync } from "three/addons/libs/fflate.module.js";
import { ThreeMFLoader } from "three/addons/loaders/3MFLoader.js";
import type { Model } from "@/lib/model-loader";

const millimetresPerUnit: Record<string, number> = {
  micron: 0.001,
  millimeter: 1,
  centimeter: 10,
  inch: 25.4,
  foot: 304.8,
  meter: 1000,
};

/** Reads a 3MF. Each object placed in it is one part. */
export function load3mf(content: ArrayBuffer): Model {
  const unit = checkModels(content);
  const model = new ThreeMFLoader().parse(content);
  model.scale.setScalar(unit);
  return model;
}

/**
 * Finds damage that the three.js loader would skip, showing only some of the
 * parts or the wrong ones. Returns the file's unit in millimetres, which the
 * loader ignores.
 */
function checkModels(content: ArrayBuffer): number {
  const files = unzipSync(new Uint8Array(content), {
    filter: ({ name }) => /^3D\/.*\.model$/.test(name),
  });
  const objectIds = new Set<string | null>();
  let unit: number | undefined;
  for (const [name, bytes] of Object.entries(files)) {
    const xml = new DOMParser().parseFromString(
      strFromU8(bytes),
      "application/xml"
    );
    if (xml.querySelector("parsererror")) {
      throw new Error(`Damaged 3MF: ${name} is not valid XML`);
    }
    for (const object of xml.querySelectorAll("object")) {
      const id = object.getAttribute("id");
      // The loader looks objects up by ID alone, across all files.
      if (objectIds.has(id)) throw new Error(`Repeated 3MF object ID: ${id}`);
      objectIds.add(id);
    }
    // The main model, which places the parts. The others are in subfolders.
    if (/^3D\/[^/]*$/.test(name)) {
      const unitName = xml.documentElement.getAttribute("unit");
      unit = millimetresPerUnit[unitName ?? "millimeter"];
    }
  }
  if (unit === undefined) throw new Error("No 3MF model with a known unit");
  return unit;
}
