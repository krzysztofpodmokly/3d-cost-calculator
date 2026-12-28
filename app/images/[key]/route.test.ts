import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveFile } from "@/lib/storage";
import { GET } from "./route";

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "images-test-"));
  vi.stubEnv("STORAGE_DIR", directory);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

function requestImage(key: string) {
  return GET(new Request("http://localhost/images/key"), {
    params: Promise.resolve({ key }),
  });
}

describe("GET /images/[key]", () => {
  it.each([
    ["jpg", "image/jpeg"],
    ["png", "image/png"],
    ["webp", "image/webp"],
  ])("serves a stored %s image as %s", async (extension, contentType) => {
    const { key } = await saveFile(Buffer.from("pixels"), extension);

    const response = await requestImage(key);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(contentType);
    expect(response.headers.get("Content-Length")).toBe("6");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=31536000, immutable"
    );
    expect(await response.text()).toBe("pixels");
  });

  it("returns 404 for a missing file", async () => {
    const response = await requestImage(
      "00000000-0000-4000-8000-000000000000.png"
    );
    expect(response.status).toBe(404);
  });

  it.each(["", "image.png", "../data.db", "../image.png"])(
    "returns 404 for the invalid key %j",
    async (key) => {
      expect((await requestImage(key)).status).toBe(404);
    }
  );

  it("returns 404 for a stored Project File", async () => {
    const { key } = await saveFile(Buffer.from("model"), "3mf");
    expect((await requestImage(key)).status).toBe(404);
  });
});
