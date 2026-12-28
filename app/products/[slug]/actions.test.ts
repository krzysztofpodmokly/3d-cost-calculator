import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { filaments, prints, products, type NewFilament } from "@/db/schema";
import { openFile } from "@/lib/storage";
import { createTestDb, type TestDb } from "@/test/setup";
import { createPrint } from "./actions";

let testDb: TestDb;
let directory: string;

const revalidated = vi.hoisted(() => [] as string[]);

vi.mock("@/db", () => ({ getDb: () => testDb }));
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidated.push(path),
}));

beforeEach(async () => {
  testDb = createTestDb();
  directory = await mkdtemp(path.join(tmpdir(), "print-actions-test-"));
  vi.stubEnv("STORAGE_DIR", directory);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 28, 12) });
  revalidated.length = 0;
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

function addProduct() {
  return testDb
    .insert(products)
    .values({ name: "Neon", slug: "neon", imageKey: "neon.png" })
    .returning()
    .get();
}

function addFilament(values: Partial<NewFilament> = {}) {
  return testDb
    .insert(filaments)
    .values({
      manufacturer: "Devil Design",
      name: "PLA",
      material: "PLA",
      colorName: "White",
      spoolWeight: 1000,
      spoolPrice: 8900,
      ...values,
    })
    .returning()
    .get();
}

/** A valid form for the given Filament; a null value leaves the field out. */
function printForm(
  filamentId: number,
  changes: Record<string, string | File | null> = {}
) {
  const fields = {
    name: "Podstawa",
    image: new File([png], "base.png", { type: "image/png" }),
    filamentId: String(filamentId),
    quantity: "1",
    filamentUsed: "42,37",
    hours: "5",
    minutes: "10",
    printedAt: "2026-12-28",
    notes: "",
    ...changes,
  };
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== null) formData.set(name, value);
  }
  return formData;
}

const readPrints = () => testDb.select().from(prints).all();

async function expectNothingStored() {
  expect(readPrints()).toEqual([]);
  expect(await readdir(directory)).toEqual([]);
}

describe("createPrint", () => {
  it("saves the Print with its image and refreshes the page and the list", async () => {
    const product = addProduct();
    const filament = addFilament();

    expect(
      await createPrint(
        product.id,
        printForm(filament.id, {
          name: "  Podstawa ",
          printedAt: "2026-12-24",
          notes: " Dysza 0,6 ",
        })
      )
    ).toEqual({ saved: true });

    const [print, ...others] = readPrints();
    expect(others).toEqual([]);
    expect(print).toMatchObject({
      name: "Podstawa",
      productId: product.id,
      filamentId: filament.id,
      imageKey: expect.stringMatching(/\.png$/),
      quantity: 1,
      filamentUsed: 42.37,
      duration: 310,
      printedAt: new Date(2026, 11, 24),
      notes: "Dysza 0,6",
      priceOverridden: false,
    });
    const file = await openFile(print.imageKey);
    expect(await buffer(file!.stream)).toEqual(png);
    expect(revalidated.sort()).toEqual(["/products", "/products/[slug]"]);
  });

  it("stores the Catalog Price as the snapshot and costs all pieces, ignoring the client's cost", async () => {
    const product = addProduct();
    const filament = addFilament({ spoolWeight: 750, spoolPrice: 7900 });

    await createPrint(
      product.id,
      printForm(filament.id, {
        quantity: "4",
        filamentUsed: "42",
        cost: "1",
        price: "1",
        priceBasis: "1",
        priceOverridden: "true",
      })
    );

    // 4 × 42 × 7900 / 750 = 1769.6, not 4 × 442
    expect(readPrints()).toMatchObject([
      {
        quantity: 4,
        price: 7900,
        priceBasis: 750,
        cost: 1770,
        priceOverridden: false,
      },
    ]);
  });

  it("stores blank notes as null", async () => {
    const product = addProduct();

    await createPrint(
      product.id,
      printForm(addFilament().id, { notes: " \n " })
    );

    expect(readPrints()).toMatchObject([{ notes: null }]);
  });

  it("accepts the smallest weight and duration", async () => {
    const product = addProduct();

    expect(
      await createPrint(
        product.id,
        printForm(addFilament().id, {
          filamentUsed: "0.01",
          hours: "",
          minutes: "1",
        })
      )
    ).toEqual({ saved: true });

    expect(readPrints()).toMatchObject([{ filamentUsed: 0.01, duration: 1 }]);
  });

  const weightError = [
    "Podaj wagę od 0,01 do 999 999,99 g, najwyżej 2 miejsca po przecinku.",
  ];
  const quantityError = ["Podaj liczbę całkowitą od 1 do 999 999."];
  const durationError = [
    "Podaj czas dłuższy niż 0, w pełnych godzinach i minutach.",
  ];

  it.each<
    [string, Record<string, string | File | null>, Record<string, string[]>]
  >([
    ["a blank name", { name: " " }, { name: ["Podaj nazwę wydruku."] }],
    ["no image", { image: null }, { image: ["Dodaj zdjęcie wydruku."] }],
    [
      "an empty file input",
      { image: new File([], "") },
      { image: ["Dodaj zdjęcie wydruku."] },
    ],
    [
      "an unsupported image",
      { image: new File(["<svg/>"], "base.png") },
      { image: ["Wybierz zdjęcie w formacie JPG, PNG lub WebP."] },
    ],
    ["no Filament", { filamentId: "" }, { filamentId: ["Wybierz filament."] }],
    ["zero weight", { filamentUsed: "0" }, { filamentUsed: weightError }],
    [
      "a weight with 3 decimal places",
      { filamentUsed: "42,375" },
      { filamentUsed: weightError },
    ],
    ["zero Quantity", { quantity: "0" }, { quantity: quantityError }],
    ["a fractional Quantity", { quantity: "1,5" }, { quantity: quantityError }],
    [
      "zero duration",
      { hours: "0", minutes: "0" },
      { duration: durationError },
    ],
    ["a malformed duration", { hours: "abc" }, { duration: durationError }],
    ["no print date", { printedAt: "" }, { printedAt: ["Podaj datę druku."] }],
    [
      "a future print date",
      { printedAt: "2026-12-29" },
      { printedAt: ["Data druku nie może być z przyszłości."] },
    ],
    [
      "several invalid fields",
      { name: "", hours: "", minutes: "", quantity: "" },
      {
        name: ["Podaj nazwę wydruku."],
        duration: durationError,
        quantity: quantityError,
      },
    ],
  ])("rejects %s and stores nothing", async (_case, changes, fieldErrors) => {
    const product = addProduct();
    const filament = addFilament();

    expect(
      await createPrint(product.id, printForm(filament.id, changes))
    ).toEqual({ fieldErrors });

    await expectNothingStored();
  });

  it("rejects an unknown and an Archived Filament", async () => {
    const product = addProduct();
    const archived = addFilament({ archivedAt: new Date() });

    for (const id of [archived.id, archived.id + 1]) {
      expect(await createPrint(product.id, printForm(id))).toEqual({
        fieldErrors: {
          filamentId: ["Ten filament nie jest już dostępny. Wybierz inny."],
        },
      });
    }

    await expectNothingStored();
  });

  it("reports a Product that no longer exists", async () => {
    const product = addProduct();
    testDb.delete(products).where(eq(products.id, product.id)).run();

    expect(await createPrint(product.id, printForm(addFilament().id))).toEqual({
      formError: "Ten produkt już nie istnieje.",
    });

    await expectNothingStored();
  });

  it("removes the stored image when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const product = addProduct();
    const filament = addFilament();
    testDb.run(
      sql`create trigger fail before insert on prints begin select raise(abort, 'disk full'); end`
    );

    expect(await createPrint(product.id, printForm(filament.id))).toEqual({
      formError: "Nie udało się zapisać wydruku. Spróbuj ponownie.",
    });

    await expectNothingStored();
  });
});
