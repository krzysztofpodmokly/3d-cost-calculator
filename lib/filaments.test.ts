import { beforeEach, describe, expect, it, vi } from "vitest";
import { filaments, prints, products, type NewFilament } from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import { listCatalogFilaments, listSelectableFilaments } from "./filaments";

let testDb: TestDb;
vi.mock("@/db", () => ({ getDb: () => testDb }));
// connection() only works inside a Next.js request.
vi.mock("next/server", () => ({ connection: async () => {} }));

beforeEach(() => {
  testDb = createTestDb();
});

function insertFilament(values: Partial<NewFilament> = {}) {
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

describe("listSelectableFilaments", () => {
  it("returns what the Print form shows, without Archived Filaments", async () => {
    const { id } = insertFilament({
      colorHex: "#ffffff",
      spoolWeight: 750,
      spoolPrice: 7900,
    });
    insertFilament({ colorName: "Black", archivedAt: new Date() });

    expect(await listSelectableFilaments()).toEqual([
      {
        id,
        manufacturer: "Devil Design",
        name: "PLA",
        colorName: "White",
        colorHex: "#ffffff",
        spoolWeight: 750,
        spoolPrice: 7900,
      },
    ]);
  });

  it("sorts by manufacturer, name, and color", async () => {
    insertFilament({ manufacturer: "Spectrum", colorName: "Red" });
    insertFilament({ name: "PLA", colorName: "White" });
    insertFilament({ name: "PLA", colorName: "Black" });
    insertFilament({ name: "PETG", colorName: "White" });

    const list = await listSelectableFilaments();
    expect(
      list.map((f) => `${f.manufacturer} ${f.name} ${f.colorName}`)
    ).toEqual([
      "Devil Design PETG White",
      "Devil Design PLA Black",
      "Devil Design PLA White",
      "Spectrum PLA Red",
    ]);
  });

  it("sorts Polish letters in their alphabetical place, whatever their case", async () => {
    for (const colorName of ["Zielony", "Żółty", "łososiowy", "Mleczny"]) {
      insertFilament({ colorName });
    }

    const list = await listSelectableFilaments();
    expect(list.map((f) => f.colorName)).toEqual([
      "łososiowy",
      "Mleczny",
      "Zielony",
      "Żółty",
    ]);
  });
});

function insertPrints(filamentId: number, count: number) {
  const product = testDb
    .insert(products)
    .values({ name: "Neon", slug: `neon-${filamentId}`, imageKey: "neon.png" })
    .returning()
    .get();
  for (let index = 0; index < count; index++) {
    testDb
      .insert(prints)
      .values({
        name: `Print ${index}`,
        productId: product.id,
        filamentId,
        imageKey: "print.png",
        quantity: 3,
        filamentUsed: 10,
        duration: 30,
        price: 8900,
        priceBasis: 1000,
        cost: 267,
      })
      .run();
  }
}

describe("listCatalogFilaments", () => {
  it("returns what the Catalog shows", async () => {
    const priceUpdatedAt = new Date("2026-11-05T12:00:00Z");
    const { id } = insertFilament({
      material: "Other",
      colorHex: "#ffffff",
      spoolWeight: 750,
      spoolPrice: 7900,
      url: "https://example.com/pla",
      priceUpdatedAt,
    });

    expect(await listCatalogFilaments()).toEqual([
      {
        id,
        manufacturer: "Devil Design",
        name: "PLA",
        material: "Other",
        colorName: "White",
        colorHex: "#ffffff",
        spoolWeight: 750,
        spoolPrice: 7900,
        url: "https://example.com/pla",
        priceUpdatedAt,
        archived: false,
        printCount: 0,
      },
    ]);
  });

  it("tells Archived Filaments apart and sorts them together with the others", async () => {
    const archivedAt = new Date();
    insertFilament({ manufacturer: "Spectrum", colorName: "Red" });
    insertFilament({ name: "PLA", colorName: "White", archivedAt });
    insertFilament({ name: "PLA", colorName: "Black" });
    insertFilament({ name: "PETG", colorName: "White", archivedAt });

    const list = await listCatalogFilaments();
    expect(
      list.map((f) => [
        `${f.manufacturer} ${f.name} ${f.colorName}`,
        f.archived,
      ])
    ).toEqual([
      ["Devil Design PETG White", true],
      ["Devil Design PLA Black", false],
      ["Devil Design PLA White", true],
      ["Spectrum PLA Red", false],
    ]);
  });

  it("counts the Prints of each Filament, not their pieces", async () => {
    insertPrints(insertFilament({ colorName: "Black" }).id, 2);
    insertFilament({ colorName: "White" });
    insertPrints(
      insertFilament({ colorName: "Red", archivedAt: new Date() }).id,
      1
    );

    const list = await listCatalogFilaments();
    expect(list.map((f) => [f.colorName, f.printCount])).toEqual([
      ["Black", 2],
      ["Red", 1],
      ["White", 0],
    ]);
  });
});
