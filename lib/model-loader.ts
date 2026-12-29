import type { Group } from "three";

/**
 * The content of a Project File, the same for every format: each child is one
 * part, placed as in the file. Units are millimetres and Z points up.
 */
export type Model = Group;

/** Reads a whole file, and throws when it is damaged. */
export type ModelLoader = (content: ArrayBuffer) => Model;
