import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { filaments, prints, products, type NewFilament } from "@/db/schema";
import { openFile, saveFile } from "@/lib/storage";
import { createTestDb, type TestDb } from "@/test/setup";
import {
  createPrint,
  deletePrint,
  deleteProjectFile,
  updatePrint,
} from "./actions";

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

const costTooLarge =
  "Koszt wydruku jest zbyt duży, aby go zapisać. Zmniejsz wagę, ilość lub cenę filamentu.";
const pricePerKgError = [
  "Podaj cenę od 0 do 9 999,99 zł, najwyżej 2 miejsca po przecinku.",
];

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

  it("costs a Print with a Price Override from the entered price per kg", async () => {
    const product = addProduct();
    const filament = addFilament({ spoolWeight: 750, spoolPrice: 7900 });

    expect(
      await createPrint(
        product.id,
        printForm(filament.id, {
          quantity: "4",
          filamentUsed: "42",
          priceOverride: "on",
          pricePerKg: "59,90",
        })
      )
    ).toEqual({ saved: true });

    // 4 × 42 × 5990 / 1000 = 1006.32
    expect(readPrints()).toMatchObject([
      { price: 5990, priceBasis: 1000, cost: 1006, priceOverridden: true },
    ]);
  });

  it("accepts a Price Override of 0", async () => {
    const product = addProduct();

    await createPrint(
      product.id,
      printForm(addFilament().id, { priceOverride: "on", pricePerKg: "0" })
    );

    expect(readPrints()).toMatchObject([
      { price: 0, priceBasis: 1000, cost: 0, priceOverridden: true },
    ]);
  });

  it.each(["1", "abc"])(
    "ignores the price %j sent while the Price Override is off",
    async (pricePerKg) => {
      const product = addProduct();

      expect(
        await createPrint(
          product.id,
          printForm(addFilament().id, { pricePerKg })
        )
      ).toEqual({ saved: true });

      expect(readPrints()).toMatchObject([
        { price: 8900, priceBasis: 1000, cost: 377, priceOverridden: false },
      ]);
    }
  );

  it("rejects a cost too large to store exactly", async () => {
    const product = addProduct();
    const filament = addFilament({ spoolWeight: 0.01, spoolPrice: 999_999 });

    expect(
      await createPrint(
        product.id,
        printForm(filament.id, {
          quantity: "999999",
          filamentUsed: "999999,99",
        })
      )
    ).toEqual({ formError: costTooLarge });

    await expectNothingStored();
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
    ...[null, "", "abc", "-1", "59,999", "10000"].map(
      (
        pricePerKg
      ): [string, Record<string, string | null>, Record<string, string[]>] => [
        `the Price Override ${JSON.stringify(pricePerKg)}`,
        { priceOverride: "on", pricePerKg },
        { pricePerKg: pricePerKgError },
      ]
    ),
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

describe("updatePrint", () => {
  const noImage = new File([], "");
  const jpg = () => new File([Buffer.from("ffd8ffe000104a46", "hex")], "a.jpg");

  /** Adds a Print of 42.37 g, costed from its Filament, with its image on disk. */
  async function addPrint(filament = addFilament()) {
    const product = addProduct();
    await createPrint(product.id, printForm(filament.id));
    revalidated.length = 0;
    return readPrints()[0];
  }

  it("recalculates from the Print's own snapshot after the Catalog Price changed", async () => {
    const print = await addPrint();
    testDb.update(filaments).set({ spoolPrice: 20000, spoolWeight: 500 }).run();

    expect(
      await updatePrint(
        print.id,
        printForm(print.filamentId, {
          image: noImage,
          quantity: "4",
          filamentUsed: "42",
        })
      )
    ).toEqual({ saved: true });

    // 4 × 42 × 8900 / 1000 = 1495.2
    expect(readPrints()).toMatchObject([
      {
        id: print.id,
        quantity: 4,
        filamentUsed: 42,
        price: 8900,
        priceBasis: 1000,
        cost: 1495,
        imageKey: print.imageKey,
      },
    ]);
    expect(await readdir(directory)).toEqual([print.imageKey]);
    expect(revalidated.sort()).toEqual(["/products", "/products/[slug]"]);
  });

  it("takes the current Catalog Price of a different Filament", async () => {
    const print = await addPrint();
    const other = addFilament({ spoolWeight: 750, spoolPrice: 7000 });
    testDb
      .update(filaments)
      .set({ spoolPrice: 7900 })
      .where(eq(filaments.id, other.id))
      .run();

    expect(
      await updatePrint(
        print.id,
        printForm(other.id, {
          image: noImage,
          quantity: "4",
          filamentUsed: "42",
          cost: "1",
          price: "1",
        })
      )
    ).toEqual({ saved: true });

    // 4 × 42 × 7900 / 750 = 1769.6
    expect(readPrints()).toMatchObject([
      { filamentId: other.id, price: 7900, priceBasis: 750, cost: 1770 },
    ]);
  });

  it("leaves the snapshot and the cost unchanged when only other fields change", async () => {
    const print = await addPrint();
    testDb.update(filaments).set({ spoolPrice: 20000 }).run();

    expect(
      await updatePrint(
        print.id,
        printForm(print.filamentId, {
          image: noImage,
          name: " Klips ",
          hours: "",
          minutes: "18",
          printedAt: "2026-12-01",
          notes: " Dysza 0,6 ",
        })
      )
    ).toEqual({ saved: true });

    expect(readPrints()).toEqual([
      {
        ...print,
        name: "Klips",
        duration: 18,
        printedAt: new Date(2026, 11, 1),
        notes: "Dysza 0,6",
        updatedAt: expect.any(Date),
      },
    ]);
  });

  it("accepts the Archived Filament the Print already uses, but no other", async () => {
    const print = await addPrint();
    const other = addFilament();
    testDb.update(filaments).set({ archivedAt: new Date() }).run();

    expect(
      await updatePrint(
        print.id,
        printForm(print.filamentId, { image: noImage, quantity: "2" })
      )
    ).toEqual({ saved: true });
    // 2 × 42.37 × 8900 / 1000 = 754.186
    const saved = readPrints();
    expect(saved).toMatchObject([{ quantity: 2, price: 8900, cost: 754 }]);

    for (const id of [other.id, other.id + 1]) {
      expect(await updatePrint(print.id, printForm(id))).toEqual({
        fieldErrors: {
          filamentId: ["Ten filament nie jest już dostępny. Wybierz inny."],
        },
      });
    }
    expect(readPrints()).toEqual(saved);
    expect(await readdir(directory)).toEqual([print.imageKey]);
  });

  /** Adds a Print of 42.37 g with a Price Override of 60 zł per kg. */
  async function addOverriddenPrint() {
    const product = addProduct();
    const filament = addFilament();
    await createPrint(
      product.id,
      printForm(filament.id, { priceOverride: "on", pricePerKg: "60" })
    );
    return readPrints()[0];
  }

  it("adds a Price Override", async () => {
    const print = await addPrint();

    expect(
      await updatePrint(
        print.id,
        printForm(print.filamentId, {
          image: noImage,
          priceOverride: "on",
          pricePerKg: "59,90",
        })
      )
    ).toEqual({ saved: true });

    // 42.37 × 5990 / 1000 = 253.7963
    expect(readPrints()).toMatchObject([
      { price: 5990, priceBasis: 1000, cost: 254, priceOverridden: true },
    ]);
  });

  it("keeps the Price Override when the Filament, weight, and Quantity change", async () => {
    const print = await addOverriddenPrint();
    const other = addFilament({ spoolWeight: 750, spoolPrice: 7900 });

    expect(
      await updatePrint(
        print.id,
        printForm(other.id, {
          image: noImage,
          quantity: "4",
          filamentUsed: "42",
          priceOverride: "on",
          pricePerKg: "60,00",
        })
      )
    ).toEqual({ saved: true });

    // 4 × 42 × 6000 / 1000 = 1008
    expect(readPrints()).toMatchObject([
      {
        filamentId: other.id,
        price: 6000,
        priceBasis: 1000,
        cost: 1008,
        priceOverridden: true,
      },
    ]);
  });

  it.each([null, new Date()])(
    "takes the current Catalog Price when the Price Override is removed (Filament archived: %s)",
    async (archivedAt) => {
      const print = await addOverriddenPrint();
      testDb
        .update(filaments)
        .set({ spoolWeight: 750, spoolPrice: 7900, archivedAt })
        .run();

      expect(
        await updatePrint(
          print.id,
          printForm(print.filamentId, { image: noImage, pricePerKg: "60" })
        )
      ).toEqual({ saved: true });

      // 42.37 × 7900 / 750 = 446.297…
      expect(readPrints()).toMatchObject([
        { price: 7900, priceBasis: 750, cost: 446, priceOverridden: false },
      ]);
    }
  );

  it("takes the other Filament's price when the Price Override is removed with a Filament change", async () => {
    const print = await addOverriddenPrint();
    const other = addFilament({ spoolWeight: 750, spoolPrice: 7900 });

    await updatePrint(print.id, printForm(other.id, { image: noImage }));

    expect(readPrints()).toMatchObject([
      {
        filamentId: other.id,
        price: 7900,
        priceBasis: 750,
        cost: 446,
        priceOverridden: false,
      },
    ]);
  });

  it("accepts a Price Override for the Print's own Archived Filament, but no other", async () => {
    const print = await addPrint();
    const other = addFilament();
    testDb.update(filaments).set({ archivedAt: new Date() }).run();
    const override = {
      image: noImage,
      priceOverride: "on",
      pricePerKg: "60",
    };

    expect(await updatePrint(print.id, printForm(other.id, override))).toEqual({
      fieldErrors: {
        filamentId: ["Ten filament nie jest już dostępny. Wybierz inny."],
      },
    });
    expect(readPrints()).toEqual([print]);

    expect(
      await updatePrint(print.id, printForm(print.filamentId, override))
    ).toEqual({ saved: true });
    expect(readPrints()).toMatchObject([
      { price: 6000, priceBasis: 1000, priceOverridden: true },
    ]);
  });

  it("rejects a cost too large to store exactly and changes nothing", async () => {
    const print = await addPrint();
    const other = addFilament({ spoolWeight: 0.01, spoolPrice: 999_999 });

    expect(
      await updatePrint(
        print.id,
        printForm(other.id, {
          quantity: "999999",
          filamentUsed: "999999,99",
        })
      )
    ).toEqual({ formError: costTooLarge });

    expect(readPrints()).toEqual([print]);
    expect(await readdir(directory)).toEqual([print.imageKey]);
  });

  it("replaces the image and deletes the old file", async () => {
    const print = await addPrint();

    expect(
      await updatePrint(print.id, printForm(print.filamentId, { image: jpg() }))
    ).toEqual({ saved: true });

    const [{ imageKey }] = readPrints();
    expect(imageKey).toMatch(/\.jpg$/);
    expect(await readdir(directory)).toEqual([imageKey]);
  });

  it("changes only the edited Print", async () => {
    const print = await addPrint();
    await createPrint(print.productId, printForm(print.filamentId));
    const other = readPrints()[1];

    await updatePrint(
      print.id,
      printForm(print.filamentId, { image: jpg(), quantity: "3" })
    );

    expect(readPrints()[1]).toEqual(other);
    expect(await readdir(directory)).toContain(other.imageKey);
  });

  it.each<
    [string, Record<string, string | File | null>, Record<string, string[]>]
  >([
    ["a blank name", { name: " " }, { name: ["Podaj nazwę wydruku."] }],
    [
      "an unsupported image",
      { image: new File(["<svg/>"], "base.png") },
      { image: ["Wybierz zdjęcie w formacie JPG, PNG lub WebP."] },
    ],
    // The form leaves the field out when the image is too large to send.
    [
      "a missing image field",
      { image: null },
      { image: ["Dodaj zdjęcie wydruku."] },
    ],
    [
      "zero Quantity",
      { quantity: "0" },
      { quantity: ["Podaj liczbę całkowitą od 1 do 999 999."] },
    ],
    [
      "a malformed Price Override",
      { priceOverride: "on", pricePerKg: "abc" },
      { pricePerKg: pricePerKgError },
    ],
  ])("rejects %s and changes nothing", async (_case, changes, fieldErrors) => {
    const print = await addPrint();

    expect(
      await updatePrint(print.id, printForm(print.filamentId, changes))
    ).toEqual({ fieldErrors });

    expect(readPrints()).toEqual([print]);
    expect(await readdir(directory)).toEqual([print.imageKey]);
  });

  it("keeps the old image and removes the new one when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const print = await addPrint();
    testDb.run(
      sql`create trigger fail before update on prints begin select raise(abort, 'disk full'); end`
    );

    expect(
      await updatePrint(print.id, printForm(print.filamentId, { image: jpg() }))
    ).toEqual({
      formError: "Nie udało się zapisać wydruku. Spróbuj ponownie.",
    });

    expect(readPrints()).toEqual([print]);
    expect(await readdir(directory)).toEqual([print.imageKey]);
  });

  it("succeeds and logs when the old file cannot be deleted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const print = await addPrint();
    // A directory in place of the file makes the deletion fail.
    const oldFile = path.join(directory, print.imageKey);
    await rm(oldFile);
    await mkdir(oldFile);

    expect(
      await updatePrint(print.id, printForm(print.filamentId, { image: jpg() }))
    ).toEqual({ saved: true });

    expect(readPrints()[0].imageKey).toMatch(/\.jpg$/);
    expect(log).toHaveBeenCalledOnce();
  });

  it("reports a Print that no longer exists and stores nothing", async () => {
    expect(await updatePrint(1, printForm(addFilament().id))).toEqual({
      formError: "Ten wydruk już nie istnieje.",
    });

    await expectNothingStored();
  });
});

describe("deletePrint", () => {
  /** Adds a Product with two Prints and their images on disk. */
  async function addTwoPrints() {
    const product = addProduct();
    const filament = addFilament();
    await createPrint(product.id, printForm(filament.id));
    await createPrint(product.id, printForm(filament.id, { name: "Klips" }));
    revalidated.length = 0;
    const [print, other] = readPrints();
    return { product, print, other };
  }

  it("deletes only the Print and its image, then refreshes the page and the list", async () => {
    const { product, print, other } = await addTwoPrints();

    expect(await deletePrint(print.id)).toEqual({});

    expect(readPrints()).toEqual([other]);
    expect(testDb.select().from(products).all()).toEqual([product]);
    expect(await readdir(directory)).toEqual([other.imageKey]);
    expect(revalidated.sort()).toEqual(["/products", "/products/[slug]"]);
  });

  it("keeps the Print and its image when the database delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { print, other } = await addTwoPrints();
    testDb.run(
      sql`create trigger fail before delete on prints begin select raise(abort, 'disk full'); end`
    );

    expect(await deletePrint(print.id)).toEqual({
      error: "Nie udało się usunąć wydruku. Spróbuj ponownie.",
    });

    expect(readPrints()).toEqual([print, other]);
    expect((await readdir(directory)).sort()).toEqual(
      [print.imageKey, other.imageKey].sort()
    );
  });

  it("succeeds and logs when the image cannot be deleted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { print, other } = await addTwoPrints();
    // A directory in place of the file makes the deletion fail.
    const image = path.join(directory, print.imageKey);
    await rm(image);
    await mkdir(image);

    expect(await deletePrint(print.id)).toEqual({});

    expect(readPrints()).toEqual([other]);
    expect(log).toHaveBeenCalledOnce();
    expect(revalidated.sort()).toEqual(["/products", "/products/[slug]"]);
  });

  it("counts a Print that is already gone as deleted and refreshes the page", async () => {
    const { print, other } = await addTwoPrints();
    await deletePrint(print.id);
    revalidated.length = 0;

    expect(await deletePrint(print.id)).toEqual({});

    expect(readPrints()).toEqual([other]);
    expect(await readdir(directory)).toEqual([other.imageKey]);
    expect(revalidated.sort()).toEqual(["/products", "/products/[slug]"]);
  });
});

describe("deleteProjectFile", () => {
  /** Adds a Product with a Project File and a Print, and all their files. */
  async function addProductWithFile() {
    const product = addProduct();
    await createPrint(product.id, printForm(addFilament().id));
    const { key, size } = await saveFile(Buffer.from("model"), "3mf");
    testDb
      .update(products)
      .set({
        projectFileKey: key,
        projectFileName: "neon.3mf",
        projectFileFormat: "3mf",
        projectFileSize: size,
      })
      .run();
    revalidated.length = 0;
    return { productId: product.id, key, print: readPrints()[0] };
  }

  const readProduct = () => testDb.select().from(products).get();

  it("removes only the Project File, then refreshes the page", async () => {
    const { productId, print } = await addProductWithFile();

    expect(await deleteProjectFile(productId)).toEqual({});

    expect(readProduct()).toMatchObject({
      name: "Neon",
      projectFileKey: null,
      projectFileName: null,
      projectFileFormat: null,
      projectFileSize: null,
    });
    expect(readPrints()).toEqual([print]);
    expect(await readdir(directory)).toEqual([print.imageKey]);
    expect(revalidated).toEqual(["/products/[slug]"]);
  });

  it("keeps the file when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { productId, key } = await addProductWithFile();
    testDb.run(
      sql`create trigger fail before update on products begin select raise(abort, 'disk full'); end`
    );

    expect(await deleteProjectFile(productId)).toEqual({
      error: "Nie udało się usunąć pliku. Spróbuj ponownie.",
    });

    expect(readProduct()?.projectFileKey).toBe(key);
    expect(await readdir(directory)).toContain(key);
  });

  it("counts a file missing from the disk as deleted", async () => {
    const { productId, key } = await addProductWithFile();
    await rm(path.join(directory, key));

    expect(await deleteProjectFile(productId)).toEqual({});

    expect(readProduct()?.projectFileKey).toBeNull();
  });

  it("counts a Project File or Product that is already gone as deleted", async () => {
    const { productId } = await addProductWithFile();
    await deleteProjectFile(productId);

    expect(await deleteProjectFile(productId)).toEqual({});
    expect(await deleteProjectFile(productId + 1)).toEqual({});
  });
});
