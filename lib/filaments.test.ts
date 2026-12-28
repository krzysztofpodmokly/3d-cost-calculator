import { beforeEach, describe, expect, it, vi } from "vitest";
import { filaments, type NewFilament } from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import { listSelectableFilaments } from "./filaments";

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
});
