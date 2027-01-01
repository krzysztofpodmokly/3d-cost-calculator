import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  components,
  componentUsages,
  products,
  type NewComponent,
} from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import { listCatalogComponents, listSelectableComponents } from "./components";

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
      specs: { outputVoltage: 12, power: 60 },
      unit: "pcs",
      unitPrice: 7900,
      priceUpdatedAt: new Date("2026-11-05T12:00:00Z"),
      supplier: "Botland",
      url: "https://example.com/psu",
      imageKey: "psu.png",
      notes: "Zapas mocy 20%",
    } as const;
    const { id } = insertComponent(shown);

    expect(await listCatalogComponents()).toEqual({
      active: [{ id, ...shown, productCount: 0 }],
      archived: [],
    });
  });

  it("counts each Product that uses a Component once", async () => {
    const strip = insertComponent({ name: "A" });
    insertComponent({ name: "B" });
    const addUsages = (slug: string, count: number) => {
      const product = testDb
        .insert(products)
        .values({ name: slug, slug, imageKey: "product.png" })
        .returning()
        .get();
      const usage = {
        productId: product.id,
        componentId: strip.id,
        quantity: 1,
        unit: "m",
        unitPrice: 2490,
        cost: 2490,
      } as const;
      testDb.insert(componentUsages).values(Array(count).fill(usage)).run();
    };
    addUsages("cafe", 3);
    addUsages("bar", 1);

    expect((await listCatalogComponents()).active).toMatchObject([
      { name: "A", productCount: 2 },
      { name: "B", productCount: 0 },
    ]);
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

    const { active } = await listCatalogComponents();
    expect(active.map(({ name }) => name)).toEqual([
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

  it("separates Archived Components, both sorted by category and name", async () => {
    for (const archivedAt of [null, new Date()]) {
      insertComponent({ category: "other", name: "Klej", archivedAt });
      insertComponent({ name: "RGB", archivedAt });
      insertComponent({ name: "COB", archivedAt });
    }

    const { active, archived } = await listCatalogComponents();
    for (const list of [active, archived]) {
      expect(list.map(({ name }) => name)).toEqual(["COB", "RGB", "Klej"]);
    }
  });
});

describe("listSelectableComponents", () => {
  it("offers all but Archived Components, in the order of the Catalog", async () => {
    insertComponent({ category: "other", name: "Klej", unit: "ml" });
    insertComponent({ name: "Stara taśma", archivedAt: new Date() });
    const { id } = insertComponent({ name: "Taśma" });

    const list = await listSelectableComponents();
    expect(list.map(({ name }) => name)).toEqual(["Taśma", "Klej"]);
    expect(list[0]).toEqual({
      id,
      name: "Taśma",
      category: "led_strip",
      unit: "m",
      unitPrice: 2490,
    });
  });
});
