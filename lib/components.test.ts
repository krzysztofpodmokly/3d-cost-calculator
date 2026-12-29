import { beforeEach, describe, expect, it, vi } from "vitest";
import { components, type NewComponent } from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import { listCatalogComponents } from "./components";

let testDb: TestDb;
vi.mock("@/db", () => ({ getDb: () => testDb }));
// connection() only works inside a Next.js request.
vi.mock("next/server", () => ({ connection: async () => {} }));

beforeEach(() => {
  testDb = createTestDb();
});

function insertComponent(values: Partial<NewComponent> = {}) {
  return testDb
    .insert(components)
    .values({
      name: "COB 12 V",
      category: "led_strip",
      unit: "m",
      unitPrice: 2490,
      ...values,
    })
    .returning()
    .get();
}

describe("listCatalogComponents", () => {
  it("returns what the Catalog shows", async () => {
    const shown = {
      name: "Zasilacz 60 W",
      category: "power_supply",
      unit: "pcs",
      unitPrice: 7900,
      priceUpdatedAt: new Date("2026-11-05T12:00:00Z"),
      supplier: "Botland",
      url: "https://example.com/psu",
      imageKey: "psu.png",
      notes: "Zapas mocy 20%",
    } as const;
    const { id } = insertComponent(shown);

    expect(await listCatalogComponents()).toEqual([{ id, ...shown }]);
  });

  it("sorts by category in the order of the fixed list, then by name", async () => {
    insertComponent({ category: "other", name: "Klej" });
    insertComponent({ category: "mounting", name: "Wkręt" });
    insertComponent({ category: "connector", name: "Złączka" });
    insertComponent({ category: "cable", name: "Przewód" });
    insertComponent({ category: "controller", name: "Ściemniacz" });
    insertComponent({ category: "controller", name: "Żarnik" });
    insertComponent({ category: "controller", name: "gledopto" });
    insertComponent({ category: "controller", name: "ESP32" });
    insertComponent({ category: "controller", name: "Tuya" });
    insertComponent({ category: "power_supply", name: "Zasilacz 100 W" });
    insertComponent({ category: "power_supply", name: "Zasilacz 60 W" });
    insertComponent({ category: "led_strip", name: "Taśma" });

    const list = await listCatalogComponents();
    expect(list.map(({ name }) => name)).toEqual([
      "Taśma",
      "Zasilacz 60 W",
      "Zasilacz 100 W",
      "ESP32",
      "gledopto",
      "Ściemniacz",
      "Tuya",
      "Żarnik",
      "Przewód",
      "Złączka",
      "Wkręt",
      "Klej",
    ]);
  });
});
