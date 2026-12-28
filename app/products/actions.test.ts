import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { products } from "@/db/schema";
import { openFile } from "@/lib/storage";
import { createTestDb, type TestDb } from "@/test/setup";
import { createProduct } from "./actions";

let testDb: TestDb;
let directory: string;

vi.mock("@/db", () => ({ getDb: () => testDb }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
// Like the real one, redirect() interrupts the action by throwing.
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`Redirected to ${url}`);
  },
}));

beforeEach(async () => {
  testDb = createTestDb();
  directory = await mkdtemp(path.join(tmpdir(), "actions-test-"));
  vi.stubEnv("STORAGE_DIR", directory);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

function productForm({
  name = "Kawiarnia Żółw",
  description = "",
  image = new File([png], "neon.png", { type: "image/png" }),
}: { name?: string; description?: string; image?: File | null } = {}) {
  const formData = new FormData();
  formData.set("name", name);
  formData.set("description", description);
  if (image) formData.set("image", image);
  return formData;
}

describe("createProduct", () => {
  it("saves the Product with its image and opens its page", async () => {
    await expect(
      createProduct(
        productForm({ name: "  Kawiarnia Żółw ", description: " Na ścianę " })
      )
    ).rejects.toThrow("Redirected to /products/kawiarnia-zolw");

    const [product, ...others] = testDb.select().from(products).all();
    expect(others).toEqual([]);
    expect(product).toMatchObject({
      name: "Kawiarnia Żółw",
      slug: "kawiarnia-zolw",
      description: "Na ścianę",
      imageKey: expect.stringMatching(/\.png$/),
    });
    const file = await openFile(product.imageKey);
    expect(await buffer(file!.stream)).toEqual(png);
  });

  it("stores a blank description as null", async () => {
    await expect(
      createProduct(productForm({ description: " \n " }))
    ).rejects.toThrow("Redirected");

    expect(testDb.select().from(products).get()?.description).toBeNull();
  });

  it("numbers the slugs of Products with the same name", async () => {
    for (const slug of ["neon", "neon-2", "neon-3"]) {
      await expect(
        createProduct(productForm({ name: "Neon" }))
      ).rejects.toThrow(new Error(`Redirected to /products/${slug}`));
    }

    expect(testDb.select().from(products).all()).toHaveLength(3);
    expect(await readdir(directory)).toHaveLength(3);
  });

  it.each([
    ["jpg", Buffer.from("ffd8ffe000104a46494600", "hex")],
    ["png", png],
    ["webp", Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1")],
  ])("stores %s content under its own extension", async (extension, bytes) => {
    const image = new File([bytes], "photo.gif", { type: "image/gif" });

    await expect(createProduct(productForm({ image }))).rejects.toThrow(
      "Redirected"
    );

    const [key] = await readdir(directory);
    expect(path.extname(key)).toBe(`.${extension}`);
    expect(testDb.select().from(products).get()?.imageKey).toBe(key);
  });

  it("accepts an image of exactly 10 MB", async () => {
    const image = new File([png, new Uint8Array(10_485_760 - png.length)], "a");

    await expect(createProduct(productForm({ image }))).rejects.toThrow(
      "Redirected"
    );
  });

  it.each([
    ["a blank name", { name: "  " }, { name: ["Podaj nazwę produktu."] }],
    ["no image", { image: null }, { image: ["Dodaj zdjęcie produktu."] }],
    [
      "an empty file input",
      { image: new File([], "") },
      { image: ["Dodaj zdjęcie produktu."] },
    ],
    [
      "a misleading file extension",
      { image: new File(["<svg/>"], "neon.png", { type: "image/png" }) },
      { image: ["Wybierz zdjęcie w formacie JPG, PNG lub WebP."] },
    ],
    [
      "an image over 10 MB",
      { image: new File([png, new Uint8Array(10_485_761 - png.length)], "a") },
      { image: ["Zdjęcie może mieć najwyżej 10 MB."] },
    ],
    [
      "several invalid fields",
      { name: "", image: null },
      { name: ["Podaj nazwę produktu."], image: ["Dodaj zdjęcie produktu."] },
    ],
  ])("rejects %s and stores nothing", async (_case, input, fieldErrors) => {
    expect(await createProduct(productForm(input))).toEqual({ fieldErrors });

    expect(testDb.select().from(products).all()).toEqual([]);
    expect(await readdir(directory)).toEqual([]);
  });

  it("removes the stored image when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    testDb.run(
      sql`create trigger fail before insert on products begin select raise(abort, 'disk full'); end`
    );

    expect(await createProduct(productForm())).toEqual({
      formError: "Nie udało się zapisać produktu. Spróbuj ponownie.",
    });

    expect(testDb.select().from(products).all()).toEqual([]);
    expect(await readdir(directory)).toEqual([]);
  });
});
