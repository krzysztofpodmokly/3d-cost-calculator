import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { filaments, prints, products } from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import { GET, PUT } from "./route";

let testDb: TestDb;
let directory: string;

const revalidated = vi.hoisted(() => [] as string[]);

vi.mock("@/db", () => ({ getDb: () => testDb }));
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidated.push(path),
}));

beforeEach(async () => {
  testDb = createTestDb();
  directory = await mkdtemp(path.join(tmpdir(), "project-files-test-"));
  vi.stubEnv("STORAGE_DIR", directory);
  revalidated.length = 0;
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

const threeMf = Buffer.from("PK\x03\x04 first version", "latin1");
const newThreeMf = Buffer.from("PK\x03\x04 second, longer version", "latin1");
const stl = Buffer.from("solid neon\nfacet normal 0 0 1\nendsolid neon\n");

const uploadFailed = "Nie udało się wysłać pliku. Spróbuj ponownie.";
const mismatch =
  "Zawartość pliku nie pasuje do jego rozszerzenia. Wybierz prawidłowy plik 3MF lub STL.";

function addProduct(slug = "neon") {
  return testDb
    .insert(products)
    .values({ name: slug, slug, imageKey: `${slug}.png` })
    .returning()
    .get();
}

const context = (productId: number | string) => ({
  params: Promise.resolve({ productId: String(productId) }),
});

function upload(
  productId: number | string,
  name: string | null,
  body: BodyInit | null,
  init: RequestInit = {}
) {
  const query = name === null ? "" : `?${new URLSearchParams({ name })}`;
  return PUT(
    new Request(`http://localhost/project-files/${productId}${query}`, {
      method: "PUT",
      body,
      duplex: "half",
      ...init,
    } as RequestInit),
    context(productId)
  );
}

function download(productId: number | string) {
  return GET(
    new Request(`http://localhost/project-files/${productId}`),
    context(productId)
  );
}

/** A request body that sends the chunks, then ends or fails. */
function streamOf(chunks: Iterable<Uint8Array>, error?: Error) {
  const iterator = chunks[Symbol.iterator]();
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const { done, value } = iterator.next();
      if (!done) controller.enqueue(new Uint8Array(value));
      else if (error) controller.error(error);
      else controller.close();
    },
  });
}

/** A 3MF of the given size, sent in 1 MB chunks. */
function* largeThreeMf(size: number) {
  const chunk = Buffer.alloc(1024 * 1024);
  threeMf.copy(chunk);
  for (let sent = 0; sent < size; sent += chunk.byteLength) {
    yield chunk.subarray(0, size - sent);
  }
}

const readProduct = (id: number) =>
  testDb.select().from(products).where(eq(products.id, id)).get();

async function expectError(response: Response, status: number, error: string) {
  expect(await response.json()).toEqual({ error });
  expect(response.status).toBe(status);
}

describe("PUT /project-files/[productId]", () => {
  it.each([
    ["Neon Róża v2.3mf", "3mf", threeMf],
    ["neon.STL", "stl", stl],
  ])("stores %s and refreshes the page", async (name, format, content) => {
    const other = addProduct("other");
    const product = addProduct();

    const response = await upload(product.id, name, content);

    expect(response.status).toBe(204);
    const saved = readProduct(product.id)!;
    expect(saved).toMatchObject({
      projectFileName: name,
      projectFileFormat: format,
      projectFileSize: content.byteLength,
    });
    expect(await readdir(directory)).toEqual([saved.projectFileKey]);
    expect(readProduct(other.id)).toEqual(other);
    expect(revalidated).toEqual(["/products/[slug]"]);
  });

  it("recognises a format whose first bytes arrive in small chunks", async () => {
    const product = addProduct();
    const bytes = Array.from(stl, (byte) => Uint8Array.of(byte));

    expect((await upload(product.id, "a.stl", streamOf(bytes))).status).toBe(
      204
    );
    expect(Buffer.from(await (await download(product.id)).bytes())).toEqual(
      stl
    );
  });

  it("accepts a file of exactly 100 MB", async () => {
    const product = addProduct();

    const response = await upload(
      product.id,
      "neon.3mf",
      streamOf(largeThreeMf(104_857_600))
    );

    expect(response.status).toBe(204);
    expect(readProduct(product.id)?.projectFileSize).toBe(104_857_600);
  });

  it("replaces the file and deletes the old one", async () => {
    const product = addProduct();
    await upload(product.id, "stary.stl", stl);

    expect((await upload(product.id, "nowy.3mf", newThreeMf)).status).toBe(204);

    const saved = readProduct(product.id)!;
    expect(saved).toMatchObject({
      projectFileName: "nowy.3mf",
      projectFileFormat: "3mf",
      projectFileSize: newThreeMf.byteLength,
    });
    expect(await readdir(directory)).toEqual([saved.projectFileKey]);
  });

  it("keeps the new file and logs when the old one cannot be deleted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const product = addProduct();
    await upload(product.id, "stary.3mf", threeMf);
    // A directory in place of the file makes the deletion fail.
    const old = path.join(directory, readProduct(product.id)!.projectFileKey!);
    await rm(old);
    await mkdir(old);

    expect((await upload(product.id, "nowy.3mf", newThreeMf)).status).toBe(204);

    expect(readProduct(product.id)?.projectFileName).toBe("nowy.3mf");
    expect(log).toHaveBeenCalledOnce();
  });

  it("leaves Prints and costs unchanged", async () => {
    const product = addProduct();
    const filament = testDb
      .insert(filaments)
      .values({
        manufacturer: "Devil Design",
        name: "PLA",
        material: "PLA",
        colorName: "White",
        spoolWeight: 1000,
        spoolPrice: 8900,
      })
      .returning()
      .get();
    const print = testDb
      .insert(prints)
      .values({
        name: "Podstawa",
        productId: product.id,
        filamentId: filament.id,
        imageKey: "print.png",
        filamentUsed: 42.37,
        duration: 310,
        price: 8900,
        priceBasis: 1000,
        cost: 377,
      })
      .returning()
      .get();

    await upload(product.id, "a.3mf", threeMf);
    await upload(product.id, "b.3mf", newThreeMf);

    expect(testDb.select().from(prints).all()).toEqual([print]);
  });

  describe("keeps the previous file and leaves no other when", () => {
    let product: ReturnType<typeof addProduct>;

    beforeEach(async () => {
      const { id } = addProduct();
      await upload(id, "stary.3mf", threeMf);
      product = readProduct(id)!;
      revalidated.length = 0;
    });

    afterEach(async () => {
      expect(readProduct(product.id)).toEqual(product);
      expect(await readdir(directory)).toEqual([product.projectFileKey]);
      expect(revalidated).toEqual([]);
    });

    it.each(["neon.glb", "neon", null])("the name is %j", async (name) => {
      await expectError(
        await upload(product.id, name, threeMf),
        415,
        "Wybierz plik w formacie 3MF lub STL."
      );
    });

    it.each([
      ["neon.3mf", stl],
      ["neon.stl", threeMf],
    ])("the content does not match %s", async (name, content) => {
      await expectError(await upload(product.id, name, content), 415, mismatch);
    });

    it.each([
      ["without a body", null],
      ["with an empty body", streamOf([])],
    ])("the file is empty, %s", async (_label, body) => {
      await expectError(
        await upload(product.id, "neon.3mf", body),
        400,
        "Ten plik jest pusty."
      );
    });

    it("the file is too large, whatever size was declared", async () => {
      await expectError(
        await upload(
          product.id,
          "neon.3mf",
          streamOf(largeThreeMf(104_857_601)),
          { headers: { "Content-Length": "10" } }
        ),
        413,
        "Plik projektu może mieć najwyżej 100 MB."
      );
    });

    it("the connection breaks", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      await expectError(
        await upload(
          product.id,
          "neon.3mf",
          streamOf([newThreeMf], new Error("aborted"))
        ),
        500,
        uploadFailed
      );
    });

    it("the upload is cancelled just before it is saved", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const controller = new AbortController();
      function* cancelledAtTheEnd() {
        yield newThreeMf;
        controller.abort();
      }
      const response = await upload(
        product.id,
        "neon.3mf",
        streamOf(cancelledAtTheEnd()),
        { signal: controller.signal }
      );

      expect(response.ok).toBe(false);
      // Cancelling is not a fault worth logging.
      expect(log).not.toHaveBeenCalled();
    });

    it("the database write fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      testDb.run(
        sql`create trigger fail before update on products begin select raise(abort, 'disk full'); end`
      );
      await expectError(
        await upload(product.id, "neon.3mf", newThreeMf),
        500,
        uploadFailed
      );
    });
  });

  it.each(["1", "abc"])(
    "reports the missing Product %s and stores nothing",
    async (id) => {
      await expectError(
        await upload(id, "neon.3mf", threeMf),
        404,
        "Ten produkt już nie istnieje."
      );
      expect(await readdir(directory)).toEqual([]);
    }
  );
});

describe("GET /project-files/[productId]", () => {
  it.each([
    ["neon.3mf", threeMf, "model/3mf"],
    ["neon.stl", stl, "model/stl"],
  ])("returns %s exactly as uploaded", async (name, content, type) => {
    const product = addProduct();
    await upload(product.id, name, content);

    const response = await download(product.id);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(type);
    expect(response.headers.get("Content-Length")).toBe(
      String(content.byteLength)
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(Buffer.from(await response.bytes())).toEqual(content);
  });

  it("is an attachment under the original name", async () => {
    const product = addProduct();
    await upload(product.id, `Neon Żółć "50%" (v2)'.3mf`, threeMf);

    const response = await download(product.id);
    await response.body?.cancel();

    expect(response.headers.get("Content-Disposition")).toBe(
      `attachment; filename="Neon ____ _50__ (v2)'.3mf"; filename*=UTF-8''Neon%20%C5%BB%C3%B3%C5%82%C4%87%20%2250%25%22%20%28v2%29%27.3mf`
    );
  });

  it("returns the new file after a replacement and is never cached", async () => {
    const product = addProduct();
    await upload(product.id, "neon.3mf", threeMf);
    await upload(product.id, "neon.3mf", newThreeMf);

    const response = await download(product.id);

    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(Buffer.from(await response.bytes())).toEqual(newThreeMf);
  });

  it("returns 404 for a Product without a Project File", async () => {
    expect((await download(addProduct().id)).status).toBe(404);
  });

  it.each(["1", "abc", ""])("returns 404 for the Product %j", async (id) => {
    expect((await download(id)).status).toBe(404);
  });

  it("returns 404 when the file is gone from the disk", async () => {
    const product = addProduct();
    await upload(product.id, "neon.3mf", threeMf);
    await rm(path.join(directory, readProduct(product.id)!.projectFileKey!));

    expect((await download(product.id)).status).toBe(404);
  });
});
