import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  components,
  componentUsages,
  products,
  type NewComponent,
} from "@/db/schema";
import {
  listCatalogComponents,
  listSelectableComponents,
} from "@/lib/components";
import { openFile, saveFile } from "@/lib/storage";
import { createTestDb, type TestDb } from "@/test/setup";
import {
  archiveComponent,
  createComponent,
  deleteComponent,
  restoreComponent,
  updateComponent,
} from "./actions";

let testDb: TestDb;
let directory: string;

const revalidated = vi.hoisted(() => [] as string[]);

vi.mock("@/db", () => ({ getDb: () => testDb }));
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidated.push(path),
}));
// connection() only works inside a Next.js request.
vi.mock("next/server", () => ({ connection: async () => {} }));

const now = new Date(2026, 11, 28, 12);

beforeEach(async () => {
  testDb = createTestDb();
  vi.useFakeTimers({ toFake: ["Date"], now });
  revalidated.length = 0;
  directory = await mkdtemp(path.join(tmpdir(), "component-test-"));
  vi.stubEnv("STORAGE_DIR", directory);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const jpg = Buffer.from("ffd8ffe000104a46494600", "hex");
const newImage = new File([jpg], "new.jpg", { type: "image/jpeg" });

/** What a browser sends when no file was chosen. */
const noImage = new File([], "");

type FormChanges = Record<string, string | File | null>;

/**
 * A valid form of any category without an image; a null value leaves the field
 * out. Only the fields of the chosen category may be stored.
 */
function componentForm(changes: FormChanges = {}) {
  const fields: FormChanges = {
    name: "COB 12 V",
    category: "led_strip",
    unit: "m",
    unitPrice: "24,90",
    image: noImage,
    supplier: "",
    url: "",
    notes: "",
    voltage: "12",
    kind: "cob",
    outputVoltage: "12",
    power: "60",
    controlMethod: "wifi",
    ...changes,
  };
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== null) formData.set(name, value);
  }
  return formData;
}

const readComponents = () => testDb.select().from(components).all();
const storedFiles = () => readdir(directory);

const nameError = ["Podaj nazwę komponentu."];
const categoryError = ["Wybierz typ."];
const unitError = ["Wybierz jednostkę."];
const priceError = [
  "Podaj cenę od 0 do 9 999,99 zł, najwyżej 2 miejsca po przecinku.",
];
const numberError = [
  "Podaj liczbę od 0,01 do 999 999,99, najwyżej 2 miejsca po przecinku.",
];
const urlError = ["Podaj pełny adres zaczynający się od http:// lub https://."];

const invalidForms: [string, FormChanges, Record<string, string[]>][] = [
  [
    "blank required fields",
    { name: " ", category: "", unit: "", unitPrice: "" },
    {
      name: nameError,
      category: categoryError,
      unit: unitError,
      unitPrice: priceError,
    },
  ],
  [
    "missing fields",
    { name: null, category: null, unit: null, unitPrice: null },
    {
      name: nameError,
      category: categoryError,
      unit: unitError,
      unitPrice: priceError,
    },
  ],
  ["an unknown category", { category: "tool" }, { category: categoryError }],
  ["an unknown unit", { unit: "mm" }, { unit: unitError }],
  ["a malformed price", { unitPrice: "abc" }, { unitPrice: priceError }],
  ["a negative price", { unitPrice: "-1" }, { unitPrice: priceError }],
  [
    "a price with 3 decimal places",
    { unitPrice: "0,125" },
    { unitPrice: priceError },
  ],
  [
    "a price above the limit",
    { unitPrice: "10000" },
    { unitPrice: priceError },
  ],
  [
    "an LED strip without its required specs",
    { name: "", voltage: "", kind: null },
    {
      name: nameError,
      voltage: ["Wybierz napięcie."],
      kind: ["Wybierz rodzaj taśmy."],
    },
  ],
  [
    "an LED strip with unknown choices",
    { voltage: "48", kind: "toString", lightColor: "pink" },
    {
      voltage: ["Wybierz napięcie."],
      kind: ["Wybierz rodzaj taśmy."],
      lightColor: ["Wybierz barwę z listy."],
    },
  ],
  [
    "an LED strip with malformed numbers",
    { ledsPerMeter: "0", powerPerMeter: "-5", width: "8 mm" },
    {
      ledsPerMeter: numberError,
      powerPerMeter: numberError,
      width: numberError,
    },
  ],
  [
    "a power supply without its required specs",
    { category: "power_supply", outputVoltage: " ", power: null },
    { outputVoltage: numberError, power: numberError },
  ],
  [
    "a controller without its required specs",
    { category: "controller", controlMethod: "", maxCurrent: "abc" },
    { controlMethod: ["Wybierz sterowanie."], maxCurrent: numberError },
  ],
  [
    "a power supply with zero and negative numbers",
    { category: "power_supply", outputVoltage: "0", power: "-60" },
    { outputVoltage: numberError, power: numberError },
  ],
  [
    "a controller with an unknown choice and a zero",
    { category: "controller", controlMethod: "infrared", maxCurrent: "0" },
    { controlMethod: ["Wybierz sterowanie."], maxCurrent: numberError },
  ],
  ["a script link", { url: "javascript:alert(1)" }, { url: urlError }],
  ["a link without http", { url: "example.com/cob" }, { url: urlError }],
  [
    "a valid image with an invalid field",
    { image: newImage, name: "" },
    { name: nameError },
  ],
  [
    "an unsupported image",
    { image: new File(["<svg/>"], "cob.png", { type: "image/png" }) },
    { image: ["Wybierz zdjęcie w formacie JPG, PNG lub WebP."] },
  ],
  [
    "an image over 10 MB",
    { image: new File([png, new Uint8Array(10_485_761 - png.length)], "a") },
    { image: ["Zdjęcie może mieć najwyżej 10 MB."] },
  ],
  // The form leaves the field out when the image is too large to send.
  [
    "a missing image field",
    { image: null },
    { image: ["Nie udało się odczytać zdjęcia. Wybierz je ponownie."] },
  ],
];

const saveFailed = {
  formError: "Nie udało się zapisać komponentu. Spróbuj ponownie.",
};

describe("createComponent", () => {
  it("saves the Component with its image and refreshes the pages", async () => {
    expect(
      await createComponent(
        componentForm({
          name: " Zasilacz 60 W ",
          category: "power_supply",
          unit: "pcs",
          unitPrice: "1 079.90",
          image: new File([png], "psu.png", { type: "image/png" }),
          supplier: " Botland ",
          url: " https://example.com/psu?v=12 ",
          notes: " Zapas mocy\n20% ",
          priceUpdatedAt: "0",
        })
      )
    ).toEqual({ saved: true });

    const [component, ...others] = (await listCatalogComponents()).active;
    expect(others).toEqual([]);
    expect(component).toMatchObject({
      name: "Zasilacz 60 W",
      category: "power_supply",
      unit: "pcs",
      unitPrice: 107990,
      priceUpdatedAt: now,
      supplier: "Botland",
      url: "https://example.com/psu?v=12",
      imageKey: expect.stringMatching(/\.png$/),
      notes: "Zapas mocy\n20%",
    });
    expect(await storedFiles()).toEqual([component.imageKey]);
    const file = await openFile(component.imageKey!);
    expect(await buffer(file!.stream)).toEqual(png);
    expect(revalidated.sort()).toEqual(["/components", "/products/[slug]"]);
  });

  it.each<[string, FormChanges, NewComponent["specs"]]>([
    [
      "an LED strip",
      {
        category: "led_strip",
        voltage: "24",
        kind: "neon_flex",
        ledsPerMeter: "120",
        lightColor: "rgbw",
        powerPerMeter: "9,6",
        width: " 10 ",
      },
      {
        voltage: 24,
        kind: "neon_flex",
        ledsPerMeter: 120,
        lightColor: "rgbw",
        powerPerMeter: 9.6,
        width: 10,
      },
    ],
    [
      "a power supply",
      { category: "power_supply", power: "62,5", protectionRating: " IP67 " },
      { outputVoltage: 12, power: 62.5, protectionRating: "IP67" },
    ],
    [
      "a controller",
      {
        category: "controller",
        supplyVoltage: "5–24 V",
        maxCurrent: "15",
      },
      { controlMethod: "wifi", supplyVoltage: "5–24 V", maxCurrent: 15 },
    ],
    [
      "an LED strip with only the required ones",
      { category: "led_strip", ledsPerMeter: "", lightColor: "", width: " " },
      { voltage: 12, kind: "cob" },
    ],
    ["a cable, which has none", { category: "cable" }, null],
    ["a connector, which has none", { category: "connector" }, null],
    ["a mounting part, which has none", { category: "mounting" }, null],
    ["another Component, which has none", { category: "other" }, null],
  ])("stores only the specs of %s", async (_case, changes, specs) => {
    expect(await createComponent(componentForm(changes))).toEqual({
      saved: true,
    });

    const { active } = await listCatalogComponents();
    expect(active.map((component) => component.specs)).toEqual([specs]);
  });

  it("stores blank optional fields as null", async () => {
    expect(
      await createComponent(
        componentForm({ supplier: " ", url: " ", notes: " \n " })
      )
    ).toEqual({ saved: true });

    expect((await listCatalogComponents()).active).toMatchObject([
      { supplier: null, url: null, notes: null, imageKey: null },
    ]);
    expect(await storedFiles()).toEqual([]);
  });

  it.each([
    ["0", 0],
    ["0,05", 5],
    ["9 999.99", 999999],
  ])("accepts a price of %s", async (unitPrice, expected) => {
    expect(await createComponent(componentForm({ unitPrice }))).toEqual({
      saved: true,
    });

    expect((await listCatalogComponents()).active).toMatchObject([
      { unitPrice: expected },
    ]);
  });

  it.each(invalidForms)(
    "rejects %s and stores nothing",
    async (_case, changes, fieldErrors) => {
      expect(await createComponent(componentForm(changes))).toEqual({
        fieldErrors,
      });

      expect(readComponents()).toEqual([]);
      expect(await storedFiles()).toEqual([]);
      expect(revalidated).toEqual([]);
    }
  );

  it("removes the stored image when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    testDb.run(
      sql`create trigger fail before insert on components begin select raise(abort, 'disk full'); end`
    );

    expect(await createComponent(componentForm({ image: newImage }))).toEqual(
      saveFailed
    );

    expect(await storedFiles()).toEqual([]);
  });
});

const priceUpdatedAt = new Date(2026, 5, 1, 12);

/** Adds the Component that `componentForm()` describes, priced in June. */
function addComponent(values: Partial<NewComponent> = {}) {
  return testDb
    .insert(components)
    .values({
      name: "COB 12 V",
      category: "led_strip",
      unit: "m",
      unitPrice: 2490,
      priceUpdatedAt,
      ...values,
    })
    .returning()
    .get();
}

/** Like `addComponent`, with a stored image. */
async function addComponentWithImage(values: Partial<NewComponent> = {}) {
  const { key } = await saveFile(png, "png");
  return { ...addComponent({ ...values, imageKey: key }), imageKey: key };
}

const readComponent = (id: number) =>
  testDb.select().from(components).where(eq(components.id, id)).get();

/** Records a use of the Component that `addComponent()` adds in a new Product. */
function addUsage(componentId: number) {
  const product = testDb
    .insert(products)
    .values({ name: "Neon", slug: "neon", imageKey: "neon.png" })
    .returning()
    .get();
  return testDb
    .insert(componentUsages)
    .values({
      productId: product.id,
      componentId,
      quantity: 2.5,
      unit: "m",
      unitPrice: 2490,
      cost: 6225,
    })
    .returning()
    .get();
}

const readUsages = () => testDb.select().from(componentUsages).all();

describe("updateComponent", () => {
  it("saves all fields of only that Component and refreshes the pages", async () => {
    const { id } = addComponent();
    const other = addComponent({ name: "RGB 24 V" });

    expect(
      await updateComponent(
        id,
        componentForm({
          name: "Zasilacz 60 W",
          category: "power_supply",
          unit: "pcs",
          unitPrice: "79",
          image: newImage,
          supplier: "Botland",
          url: "http://example.com/psu",
          notes: "Zapas mocy",
        })
      )
    ).toEqual({ saved: true });

    const updated = readComponent(id)!;
    expect(updated).toMatchObject({
      name: "Zasilacz 60 W",
      category: "power_supply",
      unit: "pcs",
      unitPrice: 7900,
      imageKey: expect.stringMatching(/\.jpg$/),
      supplier: "Botland",
      url: "http://example.com/psu",
      notes: "Zapas mocy",
    });
    expect(await storedFiles()).toEqual([updated.imageKey]);
    expect(readComponent(other.id)).toEqual(other);
    expect(revalidated.sort()).toEqual(["/components", "/products/[slug]"]);
  });

  it.each([
    ["unit price", { unitPrice: "25" }],
    ["unit", { unit: "cm" }],
  ])("dates the price now when the %s changes", async (_case, changes) => {
    const { id } = addComponent();

    await updateComponent(id, componentForm(changes));

    expect(readComponent(id)?.priceUpdatedAt).toEqual(now);
  });

  it("keeps the price date when only other fields change", async () => {
    const { id } = addComponent();

    await updateComponent(
      id,
      componentForm({
        name: "COB 24 V",
        category: "other",
        unitPrice: "24.90",
        image: newImage,
        supplier: "Botland",
        url: "https://example.com/cob",
        notes: "Ciepła biel",
      })
    );

    expect(readComponent(id)).toMatchObject({
      name: "COB 24 V",
      priceUpdatedAt,
    });
  });

  it("leaves recorded Component Usages as they are", async () => {
    const { id } = addComponent();
    const usage = addUsage(id);

    await updateComponent(
      id,
      componentForm({ name: "COB 24 V", unit: "pcs", unitPrice: "99" })
    );

    expect(readComponent(id)).toMatchObject({ unit: "pcs", unitPrice: 9900 });
    expect(readUsages()).toEqual([usage]);
  });

  it.each<[string, FormChanges, NewComponent["specs"]]>([
    ["changed specs", { voltage: "24" }, { voltage: 24, kind: "cob" }],
    [
      "those of the new category",
      { category: "power_supply" },
      { outputVoltage: 12, power: 60 },
    ],
    [
      "those of a controller",
      { category: "controller", maxCurrent: "7,5" },
      { controlMethod: "wifi", maxCurrent: 7.5 },
    ],
    ["none for a category without them", { category: "other" }, null],
  ])(
    "replaces the specs with %s, leaving price and costs alone",
    async (_case, changes, specs) => {
      const { id } = addComponent({
        specs: { voltage: 12, kind: "cob", width: 8 },
      });
      const usage = addUsage(id);

      expect(await updateComponent(id, componentForm(changes))).toEqual({
        saved: true,
      });

      const updated = readComponent(id)!;
      expect(updated.specs).toEqual(specs);
      expect(updated).toMatchObject({
        unit: "m",
        unitPrice: 2490,
        priceUpdatedAt,
      });
      expect(readUsages()).toEqual([usage]);
    }
  );

  it("keeps an Archived Component archived", async () => {
    const archivedAt = new Date(2026, 6, 1);
    const { id } = addComponent({ archivedAt });

    await updateComponent(id, componentForm({ name: "COB 24 V" }));

    expect(readComponent(id)).toMatchObject({ name: "COB 24 V", archivedAt });
  });

  it("clears the supplier, link, and notes", async () => {
    const { id } = addComponent({
      supplier: "Botland",
      url: "https://example.com/cob",
      notes: "Ciepła biel",
    });

    await updateComponent(id, componentForm());

    expect(readComponent(id)).toMatchObject({
      supplier: null,
      url: null,
      notes: null,
    });
  });

  it("keeps the image when no new one was chosen", async () => {
    const { id, imageKey } = await addComponentWithImage();

    expect(
      await updateComponent(id, componentForm({ name: "COB 24 V" }))
    ).toEqual({ saved: true });

    expect(readComponent(id)).toMatchObject({ name: "COB 24 V", imageKey });
    expect(await storedFiles()).toEqual([imageKey]);
  });

  it.each([
    ["replaces the image", {}],
    ["prefers a new image over removing it", { removeImage: "on" }],
  ])("%s and deletes the old file", async (_case, changes) => {
    const { id } = await addComponentWithImage();

    expect(
      await updateComponent(id, componentForm({ image: newImage, ...changes }))
    ).toEqual({ saved: true });

    const imageKey = readComponent(id)!.imageKey!;
    expect(await storedFiles()).toEqual([imageKey]);
    expect(await buffer((await openFile(imageKey))!.stream)).toEqual(jpg);
  });

  it("removes the image and its file", async () => {
    const { id } = await addComponentWithImage();

    expect(
      await updateComponent(id, componentForm({ removeImage: "on" }))
    ).toEqual({ saved: true });

    expect(readComponent(id)?.imageKey).toBeNull();
    expect(await storedFiles()).toEqual([]);
  });

  it("accepts removing an image that is already gone", async () => {
    const { id } = addComponent();

    expect(
      await updateComponent(id, componentForm({ removeImage: "on" }))
    ).toEqual({ saved: true });
  });

  it.each([
    ...invalidForms,
    [
      "a missing image field while removing the image",
      { image: null, removeImage: "on" },
      { image: ["Nie udało się odczytać zdjęcia. Wybierz je ponownie."] },
    ] satisfies (typeof invalidForms)[number],
  ])("rejects %s and changes nothing", async (_case, changes, fieldErrors) => {
    const component = await addComponentWithImage();

    expect(await updateComponent(component.id, componentForm(changes))).toEqual(
      { fieldErrors }
    );

    expect(readComponents()).toEqual([component]);
    expect(await storedFiles()).toEqual([component.imageKey]);
    expect(revalidated).toEqual([]);
  });

  it.each([
    ["replacing", { image: newImage }],
    ["removing", { removeImage: "on" }],
  ])(
    "keeps the old image when the database write fails while %s it",
    async (_case, changes) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const component = await addComponentWithImage();
      testDb.run(
        sql`create trigger fail before update on components begin select raise(abort, 'disk full'); end`
      );

      expect(
        await updateComponent(component.id, componentForm(changes))
      ).toEqual(saveFailed);

      expect(readComponents()).toEqual([component]);
      expect(await storedFiles()).toEqual([component.imageKey]);
    }
  );

  it("succeeds and logs when the old file cannot be deleted", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { id, imageKey } = await addComponentWithImage();
    // A directory in place of the file makes the deletion fail.
    const oldFile = path.join(directory, imageKey);
    await rm(oldFile);
    await mkdir(oldFile);

    expect(
      await updateComponent(id, componentForm({ image: newImage }))
    ).toEqual({ saved: true });

    expect(readComponent(id)?.imageKey).toMatch(/\.jpg$/);
    expect(log).toHaveBeenCalledOnce();
  });

  it("reports a Component that no longer exists and stores nothing", async () => {
    expect(
      await updateComponent(1, componentForm({ image: newImage }))
    ).toEqual({ formError: "Ten komponent już nie istnieje." });

    expect(readComponents()).toEqual([]);
    expect(await storedFiles()).toEqual([]);
  });
});

describe("archiveComponent and restoreComponent", () => {
  const ids = (list: { id: number }[]) => list.map(({ id }) => id);

  it("moves only that Component to the archived ones, and back", async () => {
    const { id } = addComponent();
    const other = addComponent({ name: "RGB 24 V" });

    expect(await archiveComponent(id)).toEqual({});

    let catalog = await listCatalogComponents();
    expect(ids(catalog.active)).toEqual([other.id]);
    expect(ids(catalog.archived)).toEqual([id]);
    expect(ids(await listSelectableComponents())).toEqual([other.id]);
    expect(revalidated.sort()).toEqual(["/components", "/products/[slug]"]);

    revalidated.length = 0;
    expect(await restoreComponent(id)).toEqual({});

    catalog = await listCatalogComponents();
    expect(ids(catalog.active)).toEqual([id, other.id]);
    expect(catalog.archived).toEqual([]);
    expect(ids(await listSelectableComponents())).toEqual([id, other.id]);
    expect(revalidated.sort()).toEqual(["/components", "/products/[slug]"]);
  });

  it("changes no Component Usage and keeps the price, its date, and the image", async () => {
    const component = await addComponentWithImage();
    const usage = addUsage(component.id);

    for (const action of [archiveComponent, restoreComponent]) {
      expect(await action(component.id)).toEqual({});

      expect(readUsages()).toEqual([usage]);
      expect(readComponents()).toMatchObject([
        { unitPrice: 2490, priceUpdatedAt, imageKey: component.imageKey },
      ]);
      expect(await storedFiles()).toEqual([component.imageKey]);
    }
  });

  it.each([
    ["archiving", archiveComponent],
    ["restoring", restoreComponent],
  ])("reports a Component that is gone when %s", async (_case, action) => {
    expect(await action(1)).toEqual({
      error: "Ten komponent już nie istnieje.",
    });
  });

  it.each([
    [
      "archive",
      archiveComponent,
      null,
      "Nie udało się zarchiwizować komponentu. Spróbuj ponownie.",
    ],
    [
      "restore",
      restoreComponent,
      new Date(2026, 6, 1),
      "Nie udało się przywrócić komponentu. Spróbuj ponownie.",
    ],
  ])(
    "changes nothing when the database write to %s fails",
    async (_verb, action, archivedAt, error) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const component = addComponent({ archivedAt });
      testDb.run(
        sql`create trigger fail before update on components begin select raise(abort, 'disk full'); end`
      );

      expect(await action(component.id)).toEqual({ error });

      expect(readComponents()).toEqual([component]);
      expect(revalidated).toEqual([]);
    }
  );
});

describe("deleteComponent", () => {
  it.each([null, new Date(2026, 6, 1)])(
    "deletes only that unused Component with its image and refreshes the pages (archived: %s)",
    async (archivedAt) => {
      const { id } = await addComponentWithImage({ archivedAt });
      const other = await addComponentWithImage({ name: "RGB 24 V" });

      expect(await deleteComponent(id)).toEqual({});

      expect(readComponents()).toEqual([other]);
      expect(await storedFiles()).toEqual([other.imageKey]);
      expect(revalidated.sort()).toEqual(["/components", "/products/[slug]"]);
    }
  );

  it("deletes a Component without an image", async () => {
    const { id } = addComponent();

    expect(await deleteComponent(id)).toEqual({});

    expect(readComponents()).toEqual([]);
  });

  it("refuses to delete a used Component, suggests archiving, and keeps its image", async () => {
    const component = await addComponentWithImage();
    const usage = addUsage(component.id);

    expect(await deleteComponent(component.id)).toEqual({
      error:
        "Tego komponentu używa już produkt, więc nie można go usunąć. Możesz go zarchiwizować.",
    });

    expect(readComponents()).toEqual([component]);
    expect(readUsages()).toEqual([usage]);
    expect(await storedFiles()).toEqual([component.imageKey]);
  });

  it("counts a Component that is already gone as deleted and refreshes the pages", async () => {
    expect(await deleteComponent(1)).toEqual({});

    expect(revalidated.sort()).toEqual(["/components", "/products/[slug]"]);
  });

  it("changes nothing and keeps the image when the database delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const component = await addComponentWithImage();
    testDb.run(
      sql`create trigger fail before delete on components begin select raise(abort, 'disk full'); end`
    );

    expect(await deleteComponent(component.id)).toEqual({
      error: "Nie udało się usunąć komponentu. Spróbuj ponownie.",
    });

    expect(readComponents()).toEqual([component]);
    expect(await storedFiles()).toEqual([component.imageKey]);
    expect(revalidated).toEqual([]);
  });
});
