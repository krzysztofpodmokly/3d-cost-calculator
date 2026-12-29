// The single place that touches stored files (images and Project Files).
// Files live on disk under STORAGE_DIR; the database keeps only their keys, so
// another backend (S3, R2) can replace this module without a migration.
// Server-side only. `server-only` is not imported because scripts/seed.ts
// runs this module outside Next.js.

import { randomUUID } from "node:crypto";
import { mkdir, open, rename, rm } from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";

const extensionPattern = /^[a-z0-9]+$/;
const keyPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[a-z0-9]+$/;

export type StoredFile = { key: string; size: number };

/**
 * Stores a file under a new random key such as "<uuid>.3mf". Pass a stream for
 * large files. A failed write (e.g. an aborted upload) leaves nothing behind.
 */
export async function saveFile(
  content: Uint8Array | AsyncIterable<Uint8Array>,
  extension: string
): Promise<StoredFile> {
  if (!extensionPattern.test(extension)) {
    throw new RangeError(`Invalid file extension: ${extension}`);
  }

  const key = `${randomUUID()}.${extension}`;
  const target = resolveKey(key);
  const partial = `${target}.part`;
  await mkdir(path.dirname(target), { recursive: true });

  try {
    let size = 0;
    const file = await open(partial, "wx");
    try {
      const chunks = content instanceof Uint8Array ? [content] : content;
      for await (const chunk of chunks) {
        await file.writeFile(chunk);
        size += chunk.byteLength;
      }
    } finally {
      await file.close();
    }
    await rename(partial, target);
    return { key, size };
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
}

/** Stores a file, then writes its row; a failed write deletes the file. */
export async function withStoredFile<T>(
  content: Parameters<typeof saveFile>[0],
  extension: string,
  write: (file: StoredFile) => T
): Promise<T> {
  const file = await saveFile(content, extension);
  try {
    return write(file);
  } catch (error) {
    await deleteUnusedFiles([file.key]);
    throw error;
  }
}

/** Opens a stored file for reading, or returns null when it does not exist. */
export async function openFile(
  key: string
): Promise<{ stream: Readable; size: number } | null> {
  const target = resolveKey(key);
  try {
    // Opened right away, so deleting the file cannot break a started read.
    const file = await open(target);
    try {
      const { size } = await file.stat();
      return { stream: file.createReadStream(), size };
    } catch (error) {
      await file.close();
      throw error;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Deletes a stored file; a file that is already gone is not an error. */
export async function deleteFile(key: string): Promise<void> {
  await rm(resolveKey(key), { force: true });
}

/** Deletes files no row uses any more. Failures are only logged: a leftover file is harmless. */
export async function deleteUnusedFiles(keys: string[]): Promise<void> {
  for (const result of await Promise.allSettled(keys.map(deleteFile))) {
    if (result.status === "rejected") {
      console.error("Deleting an unused file failed", result.reason);
    }
  }
}

/** Checks the format of a key that comes from outside, such as a URL. */
export function isStorageKey(key: string): boolean {
  return keyPattern.test(key);
}

// Keys may arrive from URLs; the strict pattern keeps paths inside the directory.
function resolveKey(key: string): string {
  if (!isStorageKey(key)) throw new RangeError("Invalid storage key");
  // Stored files are runtime data, so keep them out of the build trace.
  return path.resolve(
    /* turbopackIgnore: true */ process.env.STORAGE_DIR ?? "storage",
    key
  );
}
