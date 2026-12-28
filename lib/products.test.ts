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
      printCount: 0,
      cost: 0,
      filamentUsed: 0,
      duration: 0,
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
      printCount: 2,
      cost: 2405,
      filamentUsed: 270.25,
      duration: 382,
    });
  });

  it("keeps the Product Cost when a Catalog Price changes", async () => {
    const cafe = insertProduct("cafe", new Date("2026-01-01"));
    insertPrints(cafe.id, [377, 1508]);

    const { changes } = testDb
      .update(filaments)
      .set({ spoolPrice: 19900 })
      .where(eq(filaments.spoolPrice, 8900))
      .run();

    expect(changes).toBe(1);
    expect(await getProduct("cafe")).toMatchObject({ cost: 1885 });
  });
});
