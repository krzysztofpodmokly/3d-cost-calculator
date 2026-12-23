import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

// Units used across the schema (column names carry no unit suffix):
// - money: integer amount in grosze (1/100 PLN); convert only via lib/pricing.ts
// - weight: grams
// - duration: minutes
// - timestamps: integer milliseconds since epoch (Drizzle `timestamp_ms`)

export const filamentMaterials = [
  "PLA",
  "PETG",
  "ABS",
  "ASA",
  "TPU",
  "Other",
] as const;

export type FilamentMaterial = (typeof filamentMaterials)[number];

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
};

export const filaments = sqliteTable(
  "filaments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    manufacturer: text("manufacturer").notNull(),
    name: text("name").notNull(),
    material: text("material", { enum: filamentMaterials }).notNull(),
    colorName: text("color_name").notNull(),
    /** Optional swatch color, e.g. "#ff0000". */
    colorHex: text("color_hex"),
    /** Grams of filament on a full spool. */
    spoolWeight: real("spool_weight").notNull(),
    /** Current catalog price of a full spool, in grosze. */
    spoolPrice: integer("spool_price").notNull(),
    url: text("url"),
    priceUpdatedAt: integer("price_updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    /** Archived filaments are hidden from selection but kept for history. */
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (table) => [
    check(
      "filaments_material_check",
      sql`${table.material} in (${sql.raw(
        filamentMaterials.map((material) => `'${material}'`).join(", ")
      )})`
    ),
    check("filaments_spool_weight_check", sql`${table.spoolWeight} > 0`),
    check("filaments_spool_price_check", sql`${table.spoolPrice} >= 0`),
  ]
);

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  /** URL segment derived from the name; regenerated when the name changes. */
  slug: text("slug").notNull().unique(),
  description: text("description"),
  ...timestamps,
});

export const prints = sqliteTable(
  "prints",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    filamentId: integer("filament_id")
      .notNull()
      .references(() => filaments.id, { onDelete: "restrict" }),
    /** Grams of filament used by the whole print run. */
    filamentUsed: real("filament_used").notNull(),
    /** Print run duration in minutes. */
    duration: integer("duration").notNull(),
    printedAt: integer("printed_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    notes: text("notes"),
    /** Snapshot: price in grosze paid for `priceBasis` grams of filament. */
    price: integer("price").notNull(),
    /** Snapshot: grams that `price` refers to (spool weight, or 1000 when overridden). */
    priceBasis: real("price_basis").notNull(),
    /** True when `price` was entered manually instead of copied from the catalog. */
    priceOverridden: integer("price_overridden", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Snapshot: filament cost in grosze, rounded half up when saved. */
    cost: integer("cost").notNull(),
    ...timestamps,
  },
  (table) => [
    index("prints_product_id_idx").on(table.productId),
    index("prints_filament_id_idx").on(table.filamentId),
    check("prints_filament_used_check", sql`${table.filamentUsed} > 0`),
    check("prints_duration_check", sql`${table.duration} >= 0`),
    check("prints_price_check", sql`${table.price} >= 0`),
    check("prints_price_basis_check", sql`${table.priceBasis} > 0`),
    check("prints_cost_check", sql`${table.cost} >= 0`),
  ]
);

export type Filament = typeof filaments.$inferSelect;
export type NewFilament = typeof filaments.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Print = typeof prints.$inferSelect;
export type NewPrint = typeof prints.$inferInsert;
