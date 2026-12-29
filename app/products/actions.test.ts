import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  components,
  componentUsages,
  filaments,
  prints,
  products,
} from "@/db/schema";
import { openFile, saveFile } from "@/lib/storage";
import { createTestDb, type TestDb } from "@/test/setup";
import { createProduct, deleteProduct, updateProduct } from "./actions";

let testDb: TestDb;
let directory: string;

vi.mock("@/db", () => ({ getDb: () => testDb }));
const revalidated = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidated.push(path),
}));
// Like the real one, redirect() interrupts the action by throwing.
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`Redirected to ${url}`);
  },
}));

beforeEach(async () => {
  testDb = createTestDb();
  revalidated.length = 0;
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

describe("updateProduct", () => {
  const noImage = new File([], "");
  const jpg = Buffer.from("ffd8ffe000104a46494600", "hex");
  const newImage = new File([jpg], "new.jpg", { type: "image/jpeg" });

  async function addProduct(name: string, slug: string) {
    const { key } = await saveFile(png, "png");
    return testDb
      .insert(products)
      .values({ name, slug, description: "Stary opis", imageKey: key })
      .returning()
      .get();
  }

  function readProduct(id: number) {
    return testDb.select().from(products).where(eq(products.id, id)).get();
  }

  it("keeps the image and the slug when only the description changes", async () => {
    await addProduct("Neon", "neon");
    const product = await addProduct("Neon", "neon-2");

    expect(
      await updateProduct(
        product.id,
        productForm({ name: " Neon ", description: " Nowy ", image: noImage })
      )
    ).toEqual({ saved: true });

    expect(readProduct(product.id)).toMatchObject({
      name: "Neon",
      slug: "neon-2",
      description: "Nowy",
      imageKey: product.imageKey,
    });
    expect(await readdir(directory)).toContain(product.imageKey);
  });

  it("stores a blank description as null", async () => {
    const product = await addProduct("Neon", "neon");

    await updateProduct(
      product.id,
      productForm({ name: "Neon", description: " ", image: noImage })
    );

    expect(readProduct(product.id)?.description).toBeNull();
  });

  it("replaces the image and deletes the old file", async () => {
    const product = await addProduct("Neon", "neon");

    expect(
      await updateProduct(
        product.id,
        productForm({ name: "Neon", image: newImage })
      )
    ).toEqual({ saved: true });

    const imageKey = readProduct(product.id)!.imageKey;
    expect(imageKey).toMatch(/\.jpg$/);
    expect(await readdir(directory)).toEqual([imageKey]);
    expect(await buffer((await openFile(imageKey))!.stream)).toEqual(jpg);
  });

  it("opens the new address after a rename", async () => {
    const product = await addProduct("Neon", "neon");
    await addProduct("Żółw", "zolw");

    await expect(
      updateProduct(product.id, productForm({ name: "Żółw", image: noImage }))
    ).rejects.toThrow(new Error("Redirected to /products/zolw-2"));

    expect(readProduct(product.id)?.slug).toBe("zolw-2");
  });

  it("does not count the Product's own slug as taken", async () => {
    const product = await addProduct("Neon", "neon");

    expect(
      await updateProduct(
        product.id,
        productForm({ name: "NEON!", image: noImage })
      )
    ).toEqual({ saved: true });

    expect(readProduct(product.id)).toMatchObject({
      name: "NEON!",
      slug: "neon",
    });
  });

  it.each([
    ["a blank name", { name: " " }, { name: ["Podaj nazwę produktu."] }],
    [
      "an unsupported image",
      { image: new File(["<svg/>"], "neon.png") },
      { image: ["Wybierz zdjęcie w formacie JPG, PNG lub WebP."] },
    ],
    // The form leaves the field out when the image is too large to send.
    [
      "a missing image field",
      { image: null },
      { image: ["Dodaj zdjęcie produktu."] },
    ],
  ])("rejects %s and changes nothing", async (_case, input, fieldErrors) => {
    const product = await addProduct("Neon", "neon");

    expect(await updateProduct(product.id, productForm(input))).toEqual({
      fieldErrors,
    });

    expect(readProduct(product.id)).toEqual(product);
    expect(await readdir(directory)).toEqual([product.imageKey]);
  });

  it("keeps the old image when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const product = await addProduct("Neon", "neon");
    testDb.run(
      sql`create trigger fail before update on products begin select raise(abort, 'disk full'); end`
    );

    expect(
      await updateProduct(product.id, productForm({ image: newImage }))
    ).toEqual({
      formError: "Nie udało się zapisać produktu. Spróbuj ponownie.",
    });

    expect(readProduct(product.id)).toEqual(product);
    expect(await readdir(directory)).toEqual([product.imageKey]);
  });

  it("succeeds and logs when the old file cannot be deleted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const product = await addProduct("Neon", "neon");
    // A directory in place of the file makes the deletion fail.
    const oldFile = path.join(directory, product.imageKey);
    await rm(oldFile);
    await mkdir(oldFile);

    expect(
      await updateProduct(
        product.id,
        productForm({ name: "Neon", image: newImage })
      )
    ).toEqual({ saved: true });

    expect(readProduct(product.id)?.imageKey).toMatch(/\.jpg$/);
    expect(log).toHaveBeenCalledOnce();
  });

  it("reports a Product that no longer exists and stores nothing", async () => {
    expect(await updateProduct(1, productForm({ image: newImage }))).toEqual({
      formError: "Ten produkt już nie istnieje.",
    });

    expect(await readdir(directory)).toEqual([]);
  });
});

describe("deleteProduct", () => {
  /** Adds a Product with a Project File and two Prints; returns all its file keys. */
  async function addFullProduct(slug: string) {
    const [image, projectFile, ...printImages] = await Promise.all(
      ["png", "3mf", "png", "jpg"].map((extension) => saveFile(png, extension))
    );
    const product = testDb
      .insert(products)
      .values({
        name: slug,
        slug,
        imageKey: image.key,
        projectFileKey: projectFile.key,
        projectFileName: "neon.3mf",
        projectFileFormat: "3mf",
        projectFileSize: projectFile.size,
      })
      .returning()
      .get();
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
    testDb
      .insert(prints)
      .values(
        printImages.map(({ key }) => ({
          name: "Podstawa",
          productId: product.id,
          filamentId: filament.id,
          imageKey: key,
          filamentUsed: 10,
          duration: 30,
          price: 8900,
          priceBasis: 1000,
          cost: 89,
        }))
      )
      .run();
    const keys = [image, projectFile, ...printImages].map(({ key }) => key);
    return { product, keys };
  }

  const readAll = () => ({
    products: testDb.select().from(products).all(),
    prints: testDb.select().from(prints).all(),
  });

  it("deletes the Product, its Prints, and their files, and nothing else", async () => {
    const other = await addFullProduct("other");
    const before = readAll();
    const { product } = await addFullProduct("neon");

    await expect(deleteProduct(product.id)).rejects.toThrow(
      new Error("Redirected to /products")
    );

    expect(readAll()).toEqual(before);
    expect((await readdir(directory)).sort()).toEqual(other.keys.sort());
  });

  it("deletes its Component Usages, keeps the Component and its image, and refreshes the pages", async () => {
    const [{ product }, { product: other }] = [
      await addFullProduct("neon"),
      await addFullProduct("other"),
    ];
    const image = await saveFile(png, "png");
    const component = testDb
      .insert(components)
      .values({
        name: "COB 12 V",
        category: "led_strip",
        unit: "m",
        unitPrice: 2490,
        imageKey: image.key,
      })
      .returning()
      .get();
    const usage = {
      componentId: component.id,
      quantity: 2.5,
      unit: "m",
      unitPrice: 2490,
      cost: 6225,
    } as const;
    testDb
      .insert(componentUsages)
      .values([
        { ...usage, productId: product.id },
        { ...usage, productId: other.id },
      ])
      .run();

    await expect(deleteProduct(product.id)).rejects.toThrow("Redirected");

    expect(testDb.select().from(componentUsages).all()).toMatchObject([
      { productId: other.id },
    ]);
    expect(testDb.select().from(components).all()).toEqual([component]);
    expect(await readdir(directory)).toContain(image.key);
    expect(revalidated.sort()).toEqual([
      "/components",
      "/products",
      "/products/[slug]",
    ]);
  });

  it("keeps everything when the database delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { product, keys } = await addFullProduct("neon");
    const before = readAll();
    testDb.run(
      sql`create trigger fail before delete on products begin select raise(abort, 'disk full'); end`
    );

    expect(await deleteProduct(product.id)).toEqual({
      error: "Nie udało się usunąć produktu. Spróbuj ponownie.",
    });

    expect(readAll()).toEqual(before);
    expect((await readdir(directory)).sort()).toEqual(keys.sort());
  });

  it("logs a file that cannot be deleted and still deletes the rest", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { product } = await addFullProduct("neon");
    // A directory in place of the file makes the deletion fail.
    const image = path.join(directory, product.imageKey);
    await rm(image);
    await mkdir(image);

    await expect(deleteProduct(product.id)).rejects.toThrow("Redirected");

    expect(readAll()).toEqual({ products: [], prints: [] });
    expect(await readdir(directory)).toEqual([product.imageKey]);
    expect(log).toHaveBeenCalledOnce();
  });

  it("opens the list when the Product is already gone", async () => {
    await expect(deleteProduct(1)).rejects.toThrow("Redirected to /products");
  });
});
