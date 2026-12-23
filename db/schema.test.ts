import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/setup";
import {
  filaments,
  prints,
  products,
  type NewFilament,
  type NewPrint,
} from "./schema";

let db: TestDb;

const filament: NewFilament = {
  manufacturer: "Devil Design",
  name: "PLA",
  material: "PLA",
  colorName: "White",
  spoolWeight: 1000,
  spoolPrice: 8900,
};

function insertFilament(values: Partial<NewFilament> = {}) {
  return db
    .insert(filaments)
    .values({ ...filament, ...values })
    .returning()
    .get();
}

function insertPrint(filamentId: number, values: Partial<NewPrint> = {}) {
  return db
    .insert(prints)
    .values({
      name: "Letter K",
      filamentId,
      filamentUsed: 42,
      duration: 95,
      price: 8900,
      priceBasis: 1000,
      cost: 374,
      ...values,
    })
    .returning()
    .get();
}

beforeEach(() => {
  db = createTestDb();
});

describe("filaments", () => {
  it("fills timestamps and defaults on insert", () => {
    const row = insertFilament();
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(row.priceUpdatedAt).toBeInstanceOf(Date);
    expect(row.archivedAt).toBeNull();
  });

  it.each([
    ["zero spool weight", { spoolWeight: 0 }],
    ["negative spool price", { spoolPrice: -1 }],
  ])("rejects %s", (_label, values) => {
    expect(() => insertFilament(values)).toThrow(/CHECK constraint failed/);
  });

  it("rejects an unknown material", () => {
    expect(() =>
      insertFilament({ material: "Wood" as NewFilament["material"] })
    ).toThrow(/CHECK constraint failed/);
  });

  it("cannot be deleted while a print uses it", () => {
    const { id } = insertFilament();
    insertPrint(id);
    expect(() =>
      db.delete(filaments).where(eq(filaments.id, id)).run()
    ).toThrow(/FOREIGN KEY constraint failed/);
  });

  it("can be deleted when unused", () => {
    const { id } = insertFilament();
    db.delete(filaments).where(eq(filaments.id, id)).run();
    expect(db.select().from(filaments).all()).toEqual([]);
  });
});

describe("products", () => {
  it("requires a unique slug", () => {
    db.insert(products).values({ name: "Neon Kawa", slug: "neon-kawa" }).run();
    expect(() =>
      db.insert(products).values({ name: "Neon Kawa", slug: "neon-kawa" }).run()
    ).toThrow(/UNIQUE constraint failed/);
  });

  it("keeps its prints as unassigned when deleted", () => {
    const product = db
      .insert(products)
      .values({ name: "Neon Kawa", slug: "neon-kawa" })
      .returning()
      .get();
    const { id: filamentId } = insertFilament();
    const print = insertPrint(filamentId, { productId: product.id });

    db.delete(products).where(eq(products.id, product.id)).run();

    const remaining = db
      .select()
      .from(prints)
      .where(eq(prints.id, print.id))
      .get();
    expect(remaining?.productId).toBeNull();
    expect(remaining?.cost).toBe(374);
  });
});

describe("prints", () => {
  it("may exist without a product and defaults to catalog price", () => {
    const { id } = insertFilament();
    const print = insertPrint(id);
    expect(print.productId).toBeNull();
    expect(print.priceOverridden).toBe(false);
    expect(print.printedAt).toBeInstanceOf(Date);
  });

  it("rejects a missing filament", () => {
    expect(() => insertPrint(999)).toThrow(/FOREIGN KEY constraint failed/);
  });

  it.each([
    ["zero filament used", { filamentUsed: 0 }],
    ["negative duration", { duration: -1 }],
    ["negative price", { price: -1 }],
    ["zero price basis", { priceBasis: 0 }],
    ["negative cost", { cost: -1 }],
  ])("rejects %s", (_label, values) => {
    const { id } = insertFilament();
    expect(() => insertPrint(id, values)).toThrow(/CHECK constraint failed/);
  });

  it("keeps its snapshot when the catalog price changes", () => {
    const { id } = insertFilament();
    const print = insertPrint(id);

    db.update(filaments)
      .set({ spoolPrice: 9900 })
      .where(eq(filaments.id, id))
      .run();

    const stored = db
      .select()
      .from(prints)
      .where(eq(prints.id, print.id))
      .get();
    expect(stored).toMatchObject({ price: 8900, priceBasis: 1000, cost: 374 });
  });
});
