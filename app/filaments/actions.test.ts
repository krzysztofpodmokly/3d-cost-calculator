import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPrint } from "@/app/products/[slug]/actions";
import { filaments, prints, products, type NewFilament } from "@/db/schema";
import { listCatalogFilaments, listSelectableFilaments } from "@/lib/filaments";
import { getProduct } from "@/lib/products";
import { createTestDb, type TestDb } from "@/test/setup";
import {
  archiveFilament,
  createFilament,
  deleteFilament,
  restoreFilament,
  updateFilament,
} from "./actions";

let testDb: TestDb;

const revalidated = vi.hoisted(() => [] as string[]);

vi.mock("@/db", () => ({ getDb: () => testDb }));
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidated.push(path),
}));
// connection() only works inside a Next.js request.
vi.mock("next/server", () => ({ connection: async () => {} }));

const now = new Date(2026, 11, 28, 12);

beforeEach(() => {
  testDb = createTestDb();
  vi.useFakeTimers({ toFake: ["Date"], now });
  revalidated.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A valid form; a null value leaves the field out. */
function filamentForm(changes: Record<string, string | null> = {}) {
  const fields = {
    manufacturer: "Devil Design",
    name: "PLA Basic",
    material: "PLA",
    colorName: "Biały",
    colorHex: "",
    spoolWeight: "1000",
    spoolPrice: "89",
    url: "",
    ...changes,
  };
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== null) formData.set(name, value);
  }
  return formData;
}

const readFilaments = () => testDb.select().from(filaments).all();

const weightError = [
  "Podaj wagę od 0,01 do 999 999,99 g, najwyżej 2 miejsca po przecinku.",
];
const priceError = [
  "Podaj cenę od 0 do 9 999,99 zł, najwyżej 2 miejsca po przecinku.",
];
const colorError = ["Podaj kod w formacie #rrggbb, np. #ff0000."];
const urlError = ["Podaj pełny adres zaczynający się od http:// lub https://."];

const invalidForms: [
  string,
  Record<string, string | null>,
  Record<string, string[]>,
][] = [
  [
    "blank required fields",
    {
      manufacturer: " ",
      name: "",
      material: "",
      colorName: " ",
      spoolWeight: "",
      spoolPrice: "",
    },
    {
      manufacturer: ["Podaj producenta."],
      name: ["Podaj nazwę filamentu."],
      material: ["Wybierz materiał."],
      colorName: ["Podaj nazwę koloru."],
      spoolWeight: weightError,
      spoolPrice: priceError,
    },
  ],
  [
    "missing fields",
    { manufacturer: null, material: null },
    { manufacturer: ["Podaj producenta."], material: ["Wybierz materiał."] },
  ],
  [
    "an unknown Material",
    { material: "Wood" },
    { material: ["Wybierz materiał."] },
  ],
  ["a weight of 0", { spoolWeight: "0" }, { spoolWeight: weightError }],
  [
    "a weight with 3 decimal places",
    { spoolWeight: "1000,125" },
    { spoolWeight: weightError },
  ],
  ["a malformed price", { spoolPrice: "abc" }, { spoolPrice: priceError }],
  [
    "a price with 3 decimal places",
    { spoolPrice: "89,999" },
    { spoolPrice: priceError },
  ],
  ["a negative price", { spoolPrice: "-1" }, { spoolPrice: priceError }],
  [
    "a price above the limit",
    { spoolPrice: "10000" },
    { spoolPrice: priceError },
  ],
  ["a named color code", { colorHex: "red" }, { colorHex: colorError }],
  ["a short color code", { colorHex: "#fff" }, { colorHex: colorError }],
  ["a script link", { url: "javascript:alert(1)" }, { url: urlError }],
  ["an ftp link", { url: "ftp://example.com/pla" }, { url: urlError }],
  ["a link without http", { url: "example.com/pla" }, { url: urlError }],
  ["a link without a host", { url: "https://" }, { url: urlError }],
];

const saveFailed = {
  formError: "Nie udało się zapisać filamentu. Spróbuj ponownie.",
};

describe("createFilament", () => {
  it("saves the Filament, offers it for Prints, and refreshes the pages", async () => {
    expect(
      await createFilament(
        filamentForm({
          manufacturer: " Devil Design ",
          name: " PLA Basic ",
          material: "Other",
          colorName: " Czerwony ",
          colorHex: " #FF0000 ",
          spoolWeight: "750,5",
          spoolPrice: "1 079.90",
          url: " https://example.com/pla?color=red ",
          pricePerKilogram: "1",
          priceUpdatedAt: "0",
        })
      )
    ).toEqual({ saved: true });

    const [filament, ...others] = readFilaments();
    expect(others).toEqual([]);
    expect(filament).toMatchObject({
      manufacturer: "Devil Design",
      name: "PLA Basic",
      material: "Other",
      colorName: "Czerwony",
      colorHex: "#ff0000",
      spoolWeight: 750.5,
      spoolPrice: 107990,
      url: "https://example.com/pla?color=red",
      priceUpdatedAt: now,
      archivedAt: null,
    });
    expect(await listSelectableFilaments()).toMatchObject([
      { id: filament.id },
    ]);
    expect(revalidated.sort()).toEqual(["/filaments", "/products/[slug]"]);
  });

  it("stores a blank color code and link as null", async () => {
    await createFilament(filamentForm({ colorHex: " ", url: " " }));

    expect(readFilaments()).toMatchObject([{ colorHex: null, url: null }]);
  });

  it.each([
    ["0", 0],
    ["9 999,99", 999999],
  ])("accepts a price of %s", async (spoolPrice, expected) => {
    expect(await createFilament(filamentForm({ spoolPrice }))).toEqual({
      saved: true,
    });

    expect(readFilaments()).toMatchObject([{ spoolPrice: expected }]);
  });

  it("accepts an http link", async () => {
    const url = "http://example.com/pla";
    expect(await createFilament(filamentForm({ url }))).toEqual({
      saved: true,
    });

    expect(readFilaments()).toMatchObject([{ url }]);
  });

  it("allows two Filaments with the same details", async () => {
    await createFilament(filamentForm());
    await createFilament(filamentForm());

    expect(readFilaments()).toHaveLength(2);
  });

  it.each(invalidForms)(
    "rejects %s and stores nothing",
    async (_case, changes, fieldErrors) => {
      expect(await createFilament(filamentForm(changes))).toEqual({
        fieldErrors,
      });

      expect(readFilaments()).toEqual([]);
      expect(revalidated).toEqual([]);
    }
  );

  it("returns a readable error when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    testDb.run(
      sql`create trigger fail before insert on filaments begin select raise(abort, 'disk full'); end`
    );

    expect(await createFilament(filamentForm())).toEqual(saveFailed);
  });
});

const priceUpdatedAt = new Date(2026, 5, 1, 12);

/** Adds the Filament that `filamentForm()` describes, priced in June. */
function addFilament(values: Partial<NewFilament> = {}) {
  return testDb
    .insert(filaments)
    .values({
      manufacturer: "Devil Design",
      name: "PLA Basic",
      material: "PLA",
      colorName: "Biały",
      spoolWeight: 1000,
      spoolPrice: 8900,
      priceUpdatedAt,
      ...values,
    })
    .returning()
    .get();
}

function addProduct() {
  return testDb
    .insert(products)
    .values({ name: "Neon", slug: "neon", imageKey: "neon.png" })
    .returning()
    .get();
}

/** Adds a Print of 100 g for each Price Snapshot, one of them overridden. */
function addPrints(filamentId: number) {
  const print = {
    productId: addProduct().id,
    filamentId,
    imageKey: "print.png",
    filamentUsed: 100,
    duration: 30,
    priceBasis: 1000,
  };
  testDb
    .insert(prints)
    .values([
      { ...print, name: "Podstawa", price: 8900, cost: 890 },
      {
        ...print,
        name: "Klips",
        price: 5000,
        cost: 500,
        priceOverridden: true,
      },
    ])
    .run();
}

const readPrints = () => testDb.select().from(prints).all();

describe("updateFilament", () => {
  it("saves all fields of only that Filament and refreshes the pages", async () => {
    const { id } = addFilament();
    const other = addFilament({ colorName: "Czarny" });

    expect(
      await updateFilament(
        id,
        filamentForm({
          manufacturer: "Spectrum",
          name: "PETG Premium",
          material: "PETG",
          colorName: "Czerwony",
          colorHex: "#FF0000",
          spoolWeight: "750",
          spoolPrice: "79,90",
          url: "https://example.com/petg",
        })
      )
    ).toEqual({ saved: true });

    expect(readFilaments()).toMatchObject([
      {
        id,
        manufacturer: "Spectrum",
        name: "PETG Premium",
        material: "PETG",
        colorName: "Czerwony",
        colorHex: "#ff0000",
        spoolWeight: 750,
        spoolPrice: 7990,
        url: "https://example.com/petg",
      },
      other,
    ]);
    expect(revalidated.sort()).toEqual(["/filaments", "/products/[slug]"]);
  });

  it.each([
    ["Spool price", { spoolPrice: "95" }],
    ["Spool weight", { spoolWeight: "750" }],
  ])("dates the price now when the %s changes", async (_case, changes) => {
    const { id } = addFilament();

    await updateFilament(id, filamentForm(changes));

    expect(readFilaments()).toMatchObject([{ priceUpdatedAt: now }]);
  });

  it("keeps the price date when only other fields change", async () => {
    const { id } = addFilament();

    await updateFilament(
      id,
      filamentForm({
        manufacturer: "Spectrum",
        name: "PETG",
        material: "PETG",
        colorName: "Czerwony",
        colorHex: "#ff0000",
        spoolWeight: "1000,00",
        spoolPrice: "89.00",
        url: "https://example.com/petg",
      })
    );

    expect(readFilaments()).toMatchObject([{ name: "PETG", priceUpdatedAt }]);
  });

  it("clears the color code and link", async () => {
    const { id } = addFilament({
      colorHex: "#ffffff",
      url: "https://example.com/pla",
    });

    await updateFilament(id, filamentForm());

    expect(readFilaments()).toMatchObject([{ colorHex: null, url: null }]);
  });

  it("keeps an Archived Filament archived", async () => {
    const archivedAt = new Date(2026, 6, 1);
    const { id } = addFilament({ archivedAt });

    expect(
      await updateFilament(id, filamentForm({ name: "PLA Matt" }))
    ).toEqual({ saved: true });

    expect(readFilaments()).toMatchObject([{ name: "PLA Matt", archivedAt }]);
  });

  it("leaves saved Prints as they are and shows the new details on them", async () => {
    const { id } = addFilament();
    addPrints(id);
    const before = readPrints();

    await updateFilament(
      id,
      filamentForm({
        name: "PLA Matt",
        colorName: "Kremowy",
        spoolWeight: "500",
        spoolPrice: "200",
      })
    );

    expect(readPrints()).toEqual(before);
    const product = await getProduct("neon");
    expect(product?.cost).toBe(1390);
    for (const print of product!.prints) {
      expect(print.filament).toMatchObject({
        name: "PLA Matt",
        colorName: "Kremowy",
      });
    }
  });

  it("costs a new Print with the new Catalog Price", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "filament-test-"));
    vi.stubEnv("STORAGE_DIR", directory);
    try {
      const { id } = addFilament();
      const product = addProduct();
      await updateFilament(
        id,
        filamentForm({ spoolWeight: "750", spoolPrice: "79" })
      );

      const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
      const form = new FormData();
      form.set("name", "Podstawa");
      form.set("image", new File([png], "base.png"));
      form.set("filamentId", String(id));
      form.set("quantity", "1");
      form.set("filamentUsed", "150");
      form.set("minutes", "30");
      form.set("printedAt", "2026-12-28");
      form.set("notes", "");
      expect(await createPrint(product.id, form)).toEqual({ saved: true });

      // 150 × 7900 / 750
      expect(readPrints()).toMatchObject([
        { price: 7900, priceBasis: 750, cost: 1580 },
      ]);
    } finally {
      vi.unstubAllEnvs();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it.each(invalidForms)(
    "rejects %s and changes nothing",
    async (_case, changes, fieldErrors) => {
      const filament = addFilament();

      expect(await updateFilament(filament.id, filamentForm(changes))).toEqual({
        fieldErrors,
      });

      expect(readFilaments()).toEqual([filament]);
      expect(revalidated).toEqual([]);
    }
  );

  it("reports a Filament that no longer exists", async () => {
    const { id } = addFilament();
    testDb.delete(filaments).where(eq(filaments.id, id)).run();

    expect(await updateFilament(id, filamentForm())).toEqual({
      formError: "Ten filament już nie istnieje.",
    });

    expect(readFilaments()).toEqual([]);
  });

  it("returns a readable error when the database write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const filament = addFilament();
    testDb.run(
      sql`create trigger fail before update on filaments begin select raise(abort, 'disk full'); end`
    );

    expect(
      await updateFilament(filament.id, filamentForm({ spoolPrice: "95" }))
    ).toEqual(saveFailed);

    expect(readFilaments()).toEqual([filament]);
  });
});

describe("archiveFilament and restoreFilament", () => {
  const ids = (list: { id: number }[]) => list.map(({ id }) => id);

  async function catalogIds({ archived }: { archived: boolean }) {
    const catalog = await listCatalogFilaments();
    return ids(catalog.filter((filament) => filament.archived === archived));
  }

  it("moves only that Filament to the archived ones, and back", async () => {
    const { id } = addFilament();
    const other = addFilament({ colorName: "Czarny" });

    expect(await archiveFilament(id)).toEqual({});

    expect(await catalogIds({ archived: false })).toEqual([other.id]);
    expect(await catalogIds({ archived: true })).toEqual([id]);
    expect(ids(await listSelectableFilaments())).toEqual([other.id]);
    expect(revalidated.sort()).toEqual(["/filaments", "/products/[slug]"]);

    revalidated.length = 0;
    expect(await restoreFilament(id)).toEqual({});

    expect((await catalogIds({ archived: false })).sort()).toEqual([
      id,
      other.id,
    ]);
    expect(await catalogIds({ archived: true })).toEqual([]);
    expect(ids(await listSelectableFilaments()).sort()).toEqual([id, other.id]);
    expect(revalidated.sort()).toEqual(["/filaments", "/products/[slug]"]);
  });

  it("changes no Print and keeps the price and its date", async () => {
    const { id } = addFilament();
    addPrints(id);
    const before = readPrints();

    for (const action of [archiveFilament, restoreFilament]) {
      expect(await action(id)).toEqual({});

      expect(readPrints()).toEqual(before);
      expect(readFilaments()).toMatchObject([
        { spoolPrice: 8900, spoolWeight: 1000, priceUpdatedAt },
      ]);
    }
  });

  it.each([
    ["archiving", archiveFilament],
    ["restoring", restoreFilament],
  ])("reports a Filament that is gone when %s", async (_case, action) => {
    expect(await action(1)).toEqual({
      error: "Ten filament już nie istnieje.",
    });
  });

  it.each([
    [
      "archive",
      archiveFilament,
      null,
      "Nie udało się zarchiwizować filamentu. Spróbuj ponownie.",
    ],
    [
      "restore",
      restoreFilament,
      new Date(2026, 6, 1),
      "Nie udało się przywrócić filamentu. Spróbuj ponownie.",
    ],
  ])(
    "changes nothing when the database write to %s fails",
    async (_verb, action, archivedAt, error) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const filament = addFilament({ archivedAt });
      testDb.run(
        sql`create trigger fail before update on filaments begin select raise(abort, 'disk full'); end`
      );

      expect(await action(filament.id)).toEqual({ error });

      expect(readFilaments()).toEqual([filament]);
      expect(revalidated).toEqual([]);
    }
  );
});

describe("deleteFilament", () => {
  it.each([null, new Date(2026, 6, 1)])(
    "deletes only that unused Filament and refreshes the pages (archived: %s)",
    async (archivedAt) => {
      const { id } = addFilament({ archivedAt });
      const other = addFilament({ colorName: "Czarny" });

      expect(await deleteFilament(id)).toEqual({});

      expect(readFilaments()).toEqual([other]);
      expect(revalidated.sort()).toEqual(["/filaments", "/products/[slug]"]);
    }
  );

  it("refuses to delete a used Filament and suggests archiving", async () => {
    const filament = addFilament();
    addPrints(filament.id);
    const before = readPrints();

    expect(await deleteFilament(filament.id)).toEqual({
      error:
        "Tego filamentu używa już wydruk, więc nie można go usunąć. Możesz go zarchiwizować.",
    });

    expect(readFilaments()).toEqual([filament]);
    expect(readPrints()).toEqual(before);
  });

  it("counts a Filament that is already gone as deleted and refreshes the pages", async () => {
    expect(await deleteFilament(1)).toEqual({});

    expect(revalidated.sort()).toEqual(["/filaments", "/products/[slug]"]);
  });

  it("changes nothing when the database delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const filament = addFilament();
    testDb.run(
      sql`create trigger fail before delete on filaments begin select raise(abort, 'disk full'); end`
    );

    expect(await deleteFilament(filament.id)).toEqual({
      error: "Nie udało się usunąć filamentu. Spróbuj ponownie.",
    });

    expect(readFilaments()).toEqual([filament]);
    expect(revalidated).toEqual([]);
  });
});
