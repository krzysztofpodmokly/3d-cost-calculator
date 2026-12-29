import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { filaments, prints, products } from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import { getProduct, listProducts } from "./products";

let testDb: TestDb;
vi.mock("@/db", () => ({ getDb: () => testDb }));
// connection() only works inside a Next.js request.
vi.mock("next/server", () => ({ connection: async () => {} }));

beforeEach(() => {
  testDb = createTestDb();
});

function insertProduct(name: string, createdAt: Date) {
  return testDb
    .insert(products)
    .values({ name, slug: name, imageKey: `${name}.png`, createdAt })
    .returning()
    .get();
}

function insertFilament() {
  return testDb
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
}

function insertPrints(productId: number, costs: number[]) {
  const filament = insertFilament();
  testDb
    .insert(prints)
    .values(
      costs.map((cost) => ({
        name: "Podstawa",
        productId,
        filamentId: filament.id,
        imageKey: "print.png",
        quantity: 4,
        filamentUsed: 10,
        duration: 30,
        price: 8900,
        priceBasis: 1000,
        cost,
      }))
    )
    .run();
}

describe("listProducts", () => {
  it("returns nothing when there are no Products", async () => {
    expect(await listProducts()).toEqual([]);
  });

  it("lists the newest Products first", async () => {
    insertProduct("middle", new Date("2026-02-01"));
    insertProduct("newest", new Date("2026-03-01"));
    insertProduct("oldest", new Date("2026-01-01"));

    expect((await listProducts()).map(({ name }) => name)).toEqual([
      "newest",
      "middle",
      "oldest",
    ]);
  });

  it("puts the later of two Products created at the same time first", async () => {
    const createdAt = new Date("2026-01-01");
    insertProduct("first", createdAt);
    insertProduct("second", createdAt);

    expect((await listProducts()).map(({ name }) => name)).toEqual([
      "second",
      "first",
    ]);
  });

  it("counts Prints and sums their stored costs per Product", async () => {
    const cafe = insertProduct("cafe", new Date("2026-03-01"));
    const bar = insertProduct("bar", new Date("2026-02-01"));
    insertProduct("empty", new Date("2026-01-01"));
    insertPrints(cafe.id, [377, 1508]);
    insertPrints(bar.id, [250]);

    expect(await listProducts()).toEqual([
      {
        id: cafe.id,
        name: "cafe",
        slug: "cafe",
        imageKey: "cafe.png",
        printCount: 2,
        cost: 1885,
      },
      expect.objectContaining({ name: "bar", printCount: 1, cost: 250 }),
      expect.objectContaining({ name: "empty", printCount: 0, cost: 0 }),
    ]);
  });
});

describe("getProduct", () => {
  it("returns undefined for an unknown slug", async () => {
    insertProduct("cafe", new Date("2026-01-01"));

    expect(await getProduct("bar")).toBeUndefined();
  });

  it("returns zero totals for a Product without Prints", async () => {
    const cafe = insertProduct("cafe", new Date("2026-01-01"));
    const bar = insertProduct("bar", new Date("2026-01-01"));
    insertPrints(bar.id, [250]);

    expect(await getProduct("cafe")).toEqual({
      id: cafe.id,
      name: "cafe",
      description: null,
      imageKey: "cafe.png",
      projectFile: null,
      prints: [],
      cost: 0,
      filamentUsed: 0,
      duration: 0,
    });
  });

  it("returns the key, name, and size of the Project File", async () => {
    insertProduct("cafe", new Date("2026-01-01"));
    testDb
      .update(products)
      .set({
        projectFileKey: "key.3mf",
        projectFileName: "Neon Róża.3mf",
        projectFileFormat: "3mf",
        projectFileSize: 1_992_583,
      })
      .run();

    expect((await getProduct("cafe"))?.projectFile).toEqual({
      key: "key.3mf",
      name: "Neon Róża.3mf",
      size: 1_992_583,
    });
  });

  it("counts every piece of each Print in the totals", async () => {
    const cafe = insertProduct("cafe", new Date("2026-01-01"));
    const filament = insertFilament();
    const print = {
      productId: cafe.id,
      filamentId: filament.id,
      imageKey: "print.png",
      price: 8900,
      priceBasis: 1000,
    };
    testDb
      .insert(prints)
      .values([
        {
          ...print,
          name: "Klips",
          quantity: 4,
          filamentUsed: 42.5,
          duration: 18,
          cost: 1513,
        },
        {
          ...print,
          name: "Podstawa",
          quantity: 1,
          filamentUsed: 100.25,
          duration: 310,
          cost: 892,
        },
      ])
      .run();

    expect(await getProduct("cafe")).toMatchObject({
      cost: 2405,
      filamentUsed: 270.25,
      duration: 382,
    });
  });

  it("returns each Print with its Filament, even an archived one", async () => {
    const cafe = insertProduct("cafe", new Date("2026-01-01"));
    const filament = insertFilament();
    testDb.update(filaments).set({ archivedAt: new Date() }).run();
    const print = {
      name: "Klips",
      imageKey: "print.png",
      quantity: 4,
      filamentUsed: 42.37,
      duration: 18,
      printedAt: new Date("2026-01-02"),
      notes: "Dysza 0,6",
      price: 7900,
      priceBasis: 750,
      priceOverridden: true,
      cost: 1785,
    };
    const { id } = testDb
      .insert(prints)
      .values({ ...print, productId: cafe.id, filamentId: filament.id })
      .returning()
      .get();

    expect((await getProduct("cafe"))?.prints).toEqual([
      {
        id,
        ...print,
        filament: {
          id: filament.id,
          manufacturer: "Devil Design",
          name: "PLA",
          colorName: "White",
          colorHex: null,
          spoolWeight: 1000,
          spoolPrice: 8900,
        },
      },
    ]);
  });

  it("lists Prints in the order they were added", async () => {
    const cafe = insertProduct("cafe", new Date("2026-01-01"));
    const filament = insertFilament();
    const add = (name: string, createdAt: Date) =>
      testDb
        .insert(prints)
        .values({
          name,
          createdAt,
          productId: cafe.id,
          filamentId: filament.id,
          imageKey: "print.png",
          filamentUsed: 10,
          duration: 30,
          price: 8900,
          priceBasis: 1000,
          cost: 89,
        })
        .run();
    add("last", new Date("2026-03-01"));
    add("first", new Date("2026-01-01"));
    add("second", new Date("2026-02-01"));
    add("third", new Date("2026-02-01"));

    const product = await getProduct("cafe");
    expect(product?.prints.map(({ name }) => name)).toEqual([
      "first",
      "second",
      "third",
      "last",
    ]);
  });

  it("keeps the costs and Price Snapshots when a Catalog Price changes", async () => {
    const cafe = insertProduct("cafe", new Date("2026-01-01"));
    insertPrints(cafe.id, [377, 1508]);
    const before = await getProduct("cafe");

    const { changes } = testDb
      .update(filaments)
      .set({ spoolPrice: 19900 })
      .where(eq(filaments.spoolPrice, 8900))
      .run();

    expect(changes).toBe(1);
    expect(before).toMatchObject({ cost: 1885 });
    const after = await getProduct("cafe");
    expect(after?.cost).toBe(1885);
    const snapshots = (product: typeof after) =>
      product?.prints.map(({ price, priceBasis, cost }) => ({
        price,
        priceBasis,
        cost,
      }));
    expect(snapshots(after)).toEqual(snapshots(before));
  });
});
