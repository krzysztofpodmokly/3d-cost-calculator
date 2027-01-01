import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  components,
  componentUsages,
  products,
  type NewComponent,
} from "@/db/schema";
import { createTestDb, type TestDb } from "@/test/setup";
import {
  createComponentUsage,
  deleteComponentUsage,
  updateComponentUsage,
} from "./component-usage-actions";

let testDb: TestDb;

const revalidated = vi.hoisted(() => [] as string[]);

vi.mock("@/db", () => ({ getDb: () => testDb }));
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidated.push(path),
}));

beforeEach(() => {
  testDb = createTestDb();
  revalidated.length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

function addProduct() {
  return testDb
    .insert(products)
    .values({ name: "Neon", slug: "neon", imageKey: "neon.png" })
    .returning()
    .get();
}

function addComponent(values: Partial<NewComponent> = {}) {
  return testDb
    .insert(components)
    .values({
      name: "COB 12 V",
      category: "led_strip",
      unit: "m",
      unitPrice: 2490,
      imageKey: "cob.png",
      ...values,
    })
    .returning()
    .get();
}

/** Adds 2.5 units of a Component, or the given quantity, and returns the row. */
async function addUsage(component: { id: number }, quantity = "2,5") {
  const product = testDb.select().from(products).get() ?? addProduct();
  expect(
    await createComponentUsage(product.id, usageForm(component.id, quantity))
  ).toEqual({ saved: true });
  revalidated.length = 0;
  return readUsages().at(-1)!;
}

function form(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) formData.set(name, value);
  return formData;
}

/** The add form as sent by a page that shows the current unit and price. */
function usageForm(componentId: number | string, quantity: string) {
  const shown = readComponents().find(({ id }) => id === componentId);
  return form({
    componentId: String(componentId),
    quantity,
    ...(shown && { unit: shown.unit, unitPrice: String(shown.unitPrice) }),
  });
}

const readUsages = () => testDb.select().from(componentUsages).all();
const readComponents = () => testDb.select().from(components).all();

const allPages = ["/components", "/products", "/products/[slug]"];

const decimalError = [
  "Podaj ilość od 0,01 do 999 999,99, najwyżej 2 miejsca po przecinku.",
];
const piecesError = ["Podaj liczbę całkowitą od 1 do 999 999."];
const blankError = ["Podaj ilość."];
const costTooLarge =
  "Koszt komponentu jest zbyt duży, aby go zapisać. Zmniejsz ilość.";
const priceChanged =
  "Cena lub jednostka tego komponentu zmieniła się w katalogu. Sprawdź nowy koszt i zapisz ponownie.";
const saveFailed =
  "Nie udało się zapisać komponentu w produkcie. Spróbuj ponownie.";

const invalidQuantities = [
  ["m", "", blankError],
  ["m", "abc", decimalError],
  ["m", "0", decimalError],
  ["m", "-1", decimalError],
  ["m", "2,555", decimalError],
  ["pcs", "1,5", piecesError],
  ["pcs", "0", piecesError],
  ["pcs", "-1", piecesError],
] as const;

describe("createComponentUsage", () => {
  it("stores the current price and unit with the cost, ignoring the client's cost, and refreshes the pages", async () => {
    const product = addProduct();
    const component = addComponent();

    expect(
      await createComponentUsage(
        product.id,
        form({
          componentId: String(component.id),
          quantity: "0,33",
          unit: "m",
          unitPrice: "2490",
          cost: "1",
        })
      )
    ).toEqual({ saved: true });

    // 0.33 × 2490 = 821.7
    expect(readUsages()).toMatchObject([
      {
        productId: product.id,
        componentId: component.id,
        quantity: 0.33,
        unit: "m",
        unitPrice: 2490,
        cost: 822,
      },
    ]);
    expect(revalidated.sort()).toEqual(allPages);
  });

  it("records the same Component twice, each at the price of its time", async () => {
    const component = addComponent({ unit: "pcs", unitPrice: 219 });
    await addUsage(component, "3");
    testDb.update(components).set({ unitPrice: 300 }).run();
    await addUsage(component, "3");

    expect(readUsages()).toMatchObject([
      { unitPrice: 219, cost: 657 },
      { unitPrice: 300, cost: 900 },
    ]);
  });

  it.each(invalidQuantities)(
    "rejects for the unit %s the quantity %j",
    async (unit, quantity, error) => {
      const product = addProduct();
      const component = addComponent({ unit });

      expect(
        await createComponentUsage(
          product.id,
          usageForm(component.id, quantity)
        )
      ).toEqual({ fieldErrors: { quantity: error } });
      expect(readUsages()).toEqual([]);
    }
  );

  it("reports all blank and missing fields", async () => {
    const product = addProduct();
    const errors = {
      fieldErrors: {
        componentId: ["Wybierz komponent."],
        quantity: blankError,
      },
    };

    expect(await createComponentUsage(product.id, usageForm("", " "))).toEqual(
      errors
    );
    expect(await createComponentUsage(product.id, new FormData())).toEqual(
      errors
    );
  });

  it("rejects an unknown and an Archived Component", async () => {
    const product = addProduct();
    const archived = addComponent({ archivedAt: new Date() });

    for (const id of [archived.id, 999]) {
      expect(
        await createComponentUsage(product.id, usageForm(id, "1"))
      ).toEqual({
        fieldErrors: {
          componentId: ["Ten komponent nie jest już dostępny. Wybierz inny."],
        },
      });
    }
    expect(readUsages()).toEqual([]);
  });

  it.each([
    ["price", { unitPrice: 2990 }],
    ["unit", { unit: "cm" }],
    // The entered quantity would be invalid for the new unit.
    ["unit to pieces", { unit: "pcs" }],
  ] as const)(
    "refuses a Component whose %s changed since the page was loaded, and refreshes the pages",
    async (_change, values) => {
      const product = addProduct();
      const component = addComponent();
      const shown = usageForm(component.id, "2,5");
      testDb.update(components).set(values).run();

      expect(await createComponentUsage(product.id, shown)).toEqual({
        formError: priceChanged,
      });
      expect(readUsages()).toEqual([]);
      expect(revalidated.sort()).toEqual(allPages);

      expect(
        await createComponentUsage(product.id, usageForm(component.id, "2"))
      ).toEqual({ saved: true });
      expect(readUsages()).toMatchObject([values]);
    }
  );

  it("refuses a form without the shown price and unit", async () => {
    const product = addProduct();
    const component = addComponent();

    expect(
      await createComponentUsage(
        product.id,
        form({ componentId: String(component.id), quantity: "1" })
      )
    ).toEqual({ formError: priceChanged });
    expect(readUsages()).toEqual([]);
  });

  it("reports a Product that no longer exists", async () => {
    expect(
      await createComponentUsage(999, usageForm(addComponent().id, "1"))
    ).toEqual({ formError: "Ten produkt już nie istnieje." });
    expect(readUsages()).toEqual([]);
  });

  it("rejects a cost too large to store exactly", async () => {
    const product = addProduct();
    const component = addComponent({ unitPrice: Number.MAX_SAFE_INTEGER });

    expect(
      await createComponentUsage(product.id, usageForm(component.id, "2"))
    ).toEqual({ formError: costTooLarge });
    expect(readUsages()).toEqual([]);
  });

  it("returns a readable error when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const product = addProduct();
    const component = addComponent();
    testDb.run(
      sql`create trigger fail before insert on component_usages begin select raise(abort, 'disk full'); end`
    );

    expect(
      await createComponentUsage(product.id, usageForm(component.id, "1"))
    ).toEqual({ formError: saveFailed });
  });
});

describe("updateComponentUsage", () => {
  it("recalculates only that record from its own price and unit, even for a changed and Archived Component", async () => {
    const component = addComponent();
    const other = await addUsage(component);
    const usage = await addUsage(component);
    testDb
      .update(components)
      .set({
        name: "COB 24 V",
        unit: "pcs",
        unitPrice: 9900,
        archivedAt: new Date(),
      })
      .run();

    expect(
      await updateComponentUsage(
        usage.id,
        form({ quantity: "1,5", componentId: "999", unitPrice: "1", cost: "1" })
      )
    ).toEqual({ saved: true });

    // 1.5 × 2490 = 3735
    expect(readUsages()).toEqual([
      other,
      { ...usage, quantity: 1.5, cost: 3735, updatedAt: expect.any(Date) },
    ]);
    expect(revalidated.sort()).toEqual(allPages);
  });

  it("checks the quantity against the recorded pieces after the Component's unit changed", async () => {
    const usage = await addUsage(addComponent({ unit: "pcs" }), "2");
    testDb.update(components).set({ unit: "m" }).run();

    expect(
      await updateComponentUsage(usage.id, form({ quantity: "1,5" }))
    ).toEqual({ fieldErrors: { quantity: piecesError } });
    expect(readUsages()).toEqual([usage]);
  });

  it.each(invalidQuantities)(
    "rejects for the unit %s the quantity %j",
    async (unit, quantity, error) => {
      const usage = await addUsage(addComponent({ unit }), "2");

      expect(await updateComponentUsage(usage.id, form({ quantity }))).toEqual({
        fieldErrors: { quantity: error },
      });
      expect(readUsages()).toEqual([usage]);
    }
  );

  it("rejects a cost too large to store exactly", async () => {
    const usage = await addUsage(
      addComponent({ unitPrice: Number.MAX_SAFE_INTEGER }),
      "1"
    );

    expect(
      await updateComponentUsage(usage.id, form({ quantity: "2" }))
    ).toEqual({ formError: costTooLarge });
    expect(readUsages()).toEqual([usage]);
  });

  it("reports a record that no longer exists", async () => {
    expect(await updateComponentUsage(1, form({ quantity: "2" }))).toEqual({
      formError: "Tego komponentu nie ma już w produkcie. Odśwież stronę.",
    });
  });

  it("returns a readable error when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const usage = await addUsage(addComponent());
    testDb.run(
      sql`create trigger fail before update on component_usages begin select raise(abort, 'disk full'); end`
    );

    expect(
      await updateComponentUsage(usage.id, form({ quantity: "1" }))
    ).toEqual({ formError: saveFailed });
    expect(readUsages()).toEqual([usage]);
  });
});

describe("deleteComponentUsage", () => {
  it("deletes only that record, keeps the Archived Component, and refreshes the pages", async () => {
    const component = addComponent();
    const other = await addUsage(component);
    const usage = await addUsage(component);
    testDb
      .update(components)
      .set({ archivedAt: new Date() })
      .where(eq(components.id, component.id))
      .run();
    const before = readComponents();

    expect(await deleteComponentUsage(usage.id)).toEqual({});

    expect(readUsages()).toEqual([other]);
    expect(readComponents()).toEqual(before);
    expect(revalidated.sort()).toEqual(allPages);
  });

  it("counts a record that is already gone as deleted and refreshes the pages", async () => {
    expect(await deleteComponentUsage(1)).toEqual({});
    expect(revalidated.sort()).toEqual(allPages);
  });

  it("keeps the record when the database delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const usage = await addUsage(addComponent());
    testDb.run(
      sql`create trigger fail before delete on component_usages begin select raise(abort, 'disk full'); end`
    );

    expect(await deleteComponentUsage(usage.id)).toEqual({
      error: "Nie udało się usunąć komponentu z produktu. Spróbuj ponownie.",
    });
    expect(readUsages()).toEqual([usage]);
  });
});
