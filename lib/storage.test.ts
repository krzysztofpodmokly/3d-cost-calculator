import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteFile, openFile, saveFile } from "./storage";

const missingKey = "00000000-0000-4000-8000-000000000000.png";

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "storage-test-"));
  vi.stubEnv("STORAGE_DIR", directory);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

async function readContent(key: string) {
  const file = await openFile(key);
  return file && (await buffer(file.stream)).toString();
}

describe("saveFile", () => {
  it("stores bytes under a new key with the given extension", async () => {
    const first = await saveFile(Buffer.from("model"), "3mf");
    const second = await saveFile(Buffer.from("model"), "3mf");

    expect(first.key).toMatch(/\.3mf$/);
    expect(first.size).toBe(5);
    expect(second.key).not.toBe(first.key);
    expect(await readContent(first.key)).toBe("model");
  });

  it("stores a stream chunk by chunk", async () => {
    async function* chunks() {
      yield Buffer.from("solid ");
      yield Buffer.from("neon");
    }
    const { key, size } = await saveFile(chunks(), "stl");

    expect(size).toBe(10);
    expect(await readContent(key)).toBe("solid neon");
  });

  it("leaves nothing behind when the stream fails", async () => {
    async function* aborted() {
      yield Buffer.from("partial");
      throw new Error("aborted");
    }
    await expect(saveFile(aborted(), "stl")).rejects.toThrow("aborted");
    expect(await readdir(directory)).toEqual([]);
  });

  it.each(["", "../png", "PNG", ".png"])(
    "rejects extension %j",
    async (extension) => {
      await expect(saveFile(Buffer.from("x"), extension)).rejects.toThrow(
        RangeError
      );
    }
  );
});

describe("openFile", () => {
  it("returns the size and null for a missing file", async () => {
    const { key } = await saveFile(Buffer.from("image"), "png");
    const file = await openFile(key);
    expect(file?.size).toBe(5);
    file?.stream.destroy();
    expect(await openFile(missingKey)).toBeNull();
  });

  it("still reads the whole file when it is deleted after opening", async () => {
    const { key } = await saveFile(Buffer.from("model"), "3mf");
    const file = await openFile(key);
    await deleteFile(key);
    expect((await buffer(file!.stream)).toString()).toBe("model");
  });

  it.each(["../data.db", "data.db", "", `../${missingKey}`])(
    "rejects key %j",
    async (key) => {
      await expect(openFile(key)).rejects.toThrow(RangeError);
    }
  );
});

describe("deleteFile", () => {
  it("removes the file and ignores one that is already gone", async () => {
    const { key } = await saveFile(Buffer.from("image"), "png");
    await deleteFile(key);
    expect(await openFile(key)).toBeNull();
    await expect(deleteFile(key)).resolves.toBeUndefined();
  });

  it("rejects a path outside the storage directory", async () => {
    await expect(deleteFile("../data.db")).rejects.toThrow(RangeError);
  });
});
