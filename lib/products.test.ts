import { beforeEach, describe, expect, it, vi } from "vitest";
import { filaments, prints, products } from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import { listProducts } from "./products";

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

function insertPrints(productId: number, costs: number[]) {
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
        imageKey: "cafe.png",
        printCount: 2,
        cost: 1885,
      },
      expect.objectContaining({ name: "bar", printCount: 1, cost: 250 }),
      expect.objectContaining({ name: "empty", printCount: 0, cost: 0 }),
    ]);
  });
});
