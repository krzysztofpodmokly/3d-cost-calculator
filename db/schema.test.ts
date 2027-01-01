import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/test/setup";
import {
  components,
  componentUsages,
  filaments,
  prints,
  products,
  type NewComponent,
  type NewComponentUsage,
  type NewFilament,
  type NewPrint,
  type NewProduct,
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

function insertProduct(values: Partial<NewProduct> = {}) {
  return db
    .insert(products)
    .values({
      name: "Neon Kawa",
      slug: "neon-kawa",
      imageKey: "product.png",
      ...values,
    })
    .returning()
    .get();
}

function insertPrint(
  productId: number,
  filamentId: number,
  values: Partial<NewPrint> = {}
) {
  return db
    .insert(prints)
    .values({
      name: "Letter K",
      productId,
      filamentId,
      imageKey: "print.png",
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

function insertComponent(values: Partial<NewComponent> = {}) {
  return db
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

function insertComponentUsage(
  productId: number,
  componentId: number,
  values: Partial<NewComponentUsage> = {}
) {
  return db
    .insert(componentUsages)
    .values({
      productId,
      componentId,
      quantity: 2.5,
      unit: "m",
      unitPrice: 2490,
      cost: 6225,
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
    insertPrint(insertProduct().id, id);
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
    insertProduct();
    expect(() => insertProduct()).toThrow(/UNIQUE constraint failed/);
  });

  it("deletes only its own prints when deleted", () => {
    const { id: filamentId } = insertFilament();
    const deleted = insertProduct();
    const kept = insertProduct({ slug: "neon-kawa-2" });
    insertPrint(deleted.id, filamentId);
    const keptPrint = insertPrint(kept.id, filamentId);

    db.delete(products).where(eq(products.id, deleted.id)).run();

    expect(db.select().from(prints).all()).toEqual([keptPrint]);
    expect(db.select().from(filaments).all()).toHaveLength(1);
  });

  it("requires an image", () => {
    expect(() =>
      insertProduct({ imageKey: null as unknown as string })
    ).toThrow(/NOT NULL constraint failed/);
  });

  const projectFile = {
    projectFileKey: "project.3mf",
    projectFileName: "Neon Kawa.3mf",
    projectFileFormat: "3mf",
    projectFileSize: 1024,
  };

  it("has an optional project file in any format", () => {
    expect(insertProduct().projectFileKey).toBeNull();
    expect(insertProduct({ ...projectFile, slug: "with-3mf" })).toMatchObject(
      projectFile
    );
    expect(
      insertProduct({
        ...projectFile,
        projectFileFormat: "glb",
        slug: "with-glb",
      }).projectFileFormat
    ).toBe("glb");
  });

  it.each([
    ["without a key", { projectFileKey: null }],
    ["without a name", { projectFileName: null }],
    ["without a format", { projectFileFormat: null }],
    ["without a size", { projectFileSize: null }],
    ["with zero size", { projectFileSize: 0 }],
  ])("rejects a project file %s", (_label, values) => {
    expect(() => insertProduct({ ...projectFile, ...values })).toThrow(
      /CHECK constraint failed/
    );
  });
});

describe("prints", () => {
  let productId: number;

  beforeEach(() => {
    productId = insertProduct().id;
  });

  it("defaults to one piece at the catalog price", () => {
    const { id } = insertFilament();
    const print = insertPrint(productId, id);
    expect(print.quantity).toBe(1);
    expect(print.priceOverridden).toBe(false);
    expect(print.printedAt).toBeInstanceOf(Date);
  });

  it("rejects a missing filament or product", () => {
    const { id } = insertFilament();
    expect(() => insertPrint(productId, 999)).toThrow(
      /FOREIGN KEY constraint failed/
    );
    expect(() => insertPrint(999, id)).toThrow(/FOREIGN KEY constraint failed/);
  });

  it.each([
    ["product", { productId: null as unknown as number }],
    ["image", { imageKey: null as unknown as string }],
  ])("requires a %s", (_label, values) => {
    const { id } = insertFilament();
    expect(() => insertPrint(productId, id, values)).toThrow(
      /NOT NULL constraint failed/
    );
  });

  it.each([
    ["zero quantity", { quantity: 0 }],
    ["zero filament used", { filamentUsed: 0 }],
    ["negative duration", { duration: -1 }],
    ["negative price", { price: -1 }],
    ["zero price basis", { priceBasis: 0 }],
    ["negative cost", { cost: -1 }],
  ])("rejects %s", (_label, values) => {
    const { id } = insertFilament();
    expect(() => insertPrint(productId, id, values)).toThrow(
      /CHECK constraint failed/
    );
  });

  it("keeps its snapshot when the catalog price changes", () => {
    const { id } = insertFilament();
    const print = insertPrint(productId, id);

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

describe("components", () => {
  it("needs only a name, category, unit, and unit price", () => {
    const row = insertComponent();
    expect(row).toMatchObject({
      specs: null,
      supplier: null,
      url: null,
      imageKey: null,
      notes: null,
      archivedAt: null,
    });
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(row.priceUpdatedAt).toBeInstanceOf(Date);
  });

  it("can be free", () => {
    expect(insertComponent({ unitPrice: 0 }).unitPrice).toBe(0);
  });

  it.each([
    ["an unknown category", { category: "tool" as NewComponent["category"] }],
    ["an unknown unit", { unit: "mm" as NewComponent["unit"] }],
    ["malformed specs", { specs: sql`'{voltage'` as never }],
    ["a negative unit price", { unitPrice: -1 }],
  ])("rejects %s", (_label, values) => {
    expect(() => insertComponent(values)).toThrow(/CHECK constraint failed/);
  });

  it.each(["name", "category", "unit", "unitPrice"])(
    "requires the %s",
    (column) => {
      expect(() => insertComponent({ [column]: null })).toThrow(
        /NOT NULL constraint failed/
      );
    }
  );
});

describe("component usages", () => {
  let productId: number;
  let componentId: number;

  beforeEach(() => {
    productId = insertProduct().id;
    componentId = insertComponent().id;
  });

  it("can record the same component twice in a product", () => {
    insertComponentUsage(productId, componentId);
    insertComponentUsage(productId, componentId);
    expect(db.select().from(componentUsages).all()).toHaveLength(2);
  });

  it("can be free", () => {
    expect(
      insertComponentUsage(productId, componentId, { unitPrice: 0, cost: 0 })
    ).toMatchObject({ unitPrice: 0, cost: 0 });
  });

  it("rejects a missing component or product", () => {
    expect(() => insertComponentUsage(productId, 999)).toThrow(
      /FOREIGN KEY constraint failed/
    );
    expect(() => insertComponentUsage(999, componentId)).toThrow(
      /FOREIGN KEY constraint failed/
    );
  });

  it.each([
    ["zero quantity", { quantity: 0 }],
    ["a fraction of a piece", { quantity: 1.5, unit: "pcs" }],
    ["an unknown unit", { unit: "mm" as NewComponentUsage["unit"] }],
    ["a negative unit price", { unitPrice: -1 }],
    ["a negative cost", { cost: -1 }],
  ] as const)("rejects %s", (_label, values) => {
    expect(() => insertComponentUsage(productId, componentId, values)).toThrow(
      /CHECK constraint failed/
    );
  });

  it("are deleted with their product, unlike the component", () => {
    const other = insertProduct({ slug: "other" });
    insertComponentUsage(productId, componentId);
    const kept = insertComponentUsage(other.id, componentId);

    db.delete(products).where(eq(products.id, productId)).run();

    expect(db.select().from(componentUsages).all()).toEqual([kept]);
    expect(db.select().from(components).all()).toHaveLength(1);
  });

  it("keep their component from being deleted", () => {
    insertComponentUsage(productId, componentId);
    expect(() =>
      db.delete(components).where(eq(components.id, componentId)).run()
    ).toThrow(/FOREIGN KEY constraint failed/);
  });
});
