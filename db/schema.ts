import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import type { ComponentSpecs } from "@/lib/component-specs";

// Units used across the schema (column names carry no unit suffix):
// - money: integer amount in grosze (1/100 PLN); convert only via lib/pricing.ts
// - file size: bytes
// - weight: grams
// - duration: minutes
// - timestamps: integer milliseconds since epoch (Drizzle `timestamp_ms`)
//
// `*_key` columns hold storage keys; read and write the files via lib/storage.ts

export const filamentMaterials = [
  "PLA",
  "PETG",
  "ABS",
  "ASA",
  "TPU",
  "Other",
] as const;

export type FilamentMaterial = (typeof filamentMaterials)[number];

/** In the order in which the Catalog lists them. */
export const componentCategories = [
  "led_strip",
  "power_supply",
  "controller",
  "cable",
  "connector",
  "mounting",
  "other",
] as const;

export type ComponentCategory = (typeof componentCategories)[number];

export const componentUnits = ["pcs", "m", "cm", "g", "kg", "ml"] as const;

export type ComponentUnit = (typeof componentUnits)[number];

/** A fixed list as SQL literals, for a CHECK constraint. */
const sqlList = (values: readonly string[]) =>
  sql.raw(values.map((value) => `'${value}'`).join(", "));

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
      sql`${table.material} in (${sqlList(filamentMaterials)})`
    ),
    check("filaments_spool_weight_check", sql`${table.spoolWeight} > 0`),
    check("filaments_spool_price_check", sql`${table.spoolPrice} >= 0`),
  ]
);

export const components = sqliteTable(
  "components",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    category: text("category", { enum: componentCategories }).notNull(),
    /** Parameters of its category; null for a category without any. */
    specs: text("specs", { mode: "json" }).$type<ComponentSpecs>(),
    unit: text("unit", { enum: componentUnits }).notNull(),
    /** Current catalog price of one `unit`, in grosze. */
    unitPrice: integer("unit_price").notNull(),
    priceUpdatedAt: integer("price_updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    supplier: text("supplier"),
    url: text("url"),
    imageKey: text("image_key"),
    notes: text("notes"),
    /** Archived components are hidden from selection but kept for history. */
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (table) => [
    check(
      "components_category_check",
      sql`${table.category} in (${sqlList(componentCategories)})`
    ),
    check(
      "components_unit_check",
      sql`${table.unit} in (${sqlList(componentUnits)})`
    ),
    check(
      "components_specs_check",
      sql`${table.specs} is null or json_valid(${table.specs})`
    ),
    check("components_unit_price_check", sql`${table.unitPrice} >= 0`),
  ]
);

export const products = sqliteTable(
  "products",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    /** URL segment derived from the name; regenerated when the name changes. */
    slug: text("slug").notNull().unique(),
    description: text("description"),
    imageKey: text("image_key").notNull(),
    /** Project File; its four columns are either all set or all null. */
    projectFileKey: text("project_file_key"),
    /** Original file name, used for the download. */
    projectFileName: text("project_file_name"),
    /** File format, e.g. "3mf"; validated in the app so new formats need no migration. */
    projectFileFormat: text("project_file_format"),
    projectFileSize: integer("project_file_size"),
    ...timestamps,
  },
  (table) => [
    check(
      "products_project_file_check",
      sql`(${table.projectFileKey} is null) = (${table.projectFileName} is null) and (${table.projectFileKey} is null) = (${table.projectFileFormat} is null) and (${table.projectFileKey} is null) = (${table.projectFileSize} is null)`
    ),
    check(
      "products_project_file_size_check",
      sql`${table.projectFileSize} > 0`
    ),
  ]
);

export const prints = sqliteTable(
  "prints",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    filamentId: integer("filament_id")
      .notNull()
      .references(() => filaments.id, { onDelete: "restrict" }),
    imageKey: text("image_key").notNull(),
    /** Number of identical pieces. */
    quantity: integer("quantity").notNull().default(1),
    /** Grams of filament used by one piece. */
    filamentUsed: real("filament_used").notNull(),
    /** Print duration of one piece, in minutes. */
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
    /** Snapshot: filament cost of all pieces in grosze, rounded half up when saved. */
    cost: integer("cost").notNull(),
    ...timestamps,
  },
  (table) => [
    index("prints_product_id_idx").on(table.productId),
    index("prints_filament_id_idx").on(table.filamentId),
    check("prints_quantity_check", sql`${table.quantity} > 0`),
    check("prints_filament_used_check", sql`${table.filamentUsed} > 0`),
    check("prints_duration_check", sql`${table.duration} >= 0`),
    check("prints_price_check", sql`${table.price} >= 0`),
    check("prints_price_basis_check", sql`${table.priceBasis} > 0`),
    check("prints_cost_check", sql`${table.cost} >= 0`),
  ]
);

export const componentUsages = sqliteTable(
  "component_usages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    componentId: integer("component_id")
      .notNull()
      .references(() => components.id, { onDelete: "restrict" }),
    /** How many `unit`s were used; whole for pieces. */
    quantity: real("quantity").notNull(),
    /** Snapshot: the unit that `quantity` and `unitPrice` refer to. */
    unit: text("unit", { enum: componentUnits }).notNull(),
    /** Snapshot: price of one `unit`, in grosze. */
    unitPrice: integer("unit_price").notNull(),
    /** Snapshot: cost of the whole quantity in grosze, rounded half up when saved. */
    cost: integer("cost").notNull(),
    ...timestamps,
  },
  (table) => [
    index("component_usages_product_id_idx").on(table.productId),
    index("component_usages_component_id_idx").on(table.componentId),
    check("component_usages_quantity_check", sql`${table.quantity} > 0`),
    check(
      "component_usages_whole_pieces_check",
      sql`${table.unit} <> 'pcs' or ${table.quantity} = round(${table.quantity})`
    ),
    check(
      "component_usages_unit_check",
      sql`${table.unit} in (${sqlList(componentUnits)})`
    ),
    check("component_usages_unit_price_check", sql`${table.unitPrice} >= 0`),
    check("component_usages_cost_check", sql`${table.cost} >= 0`),
  ]
);

export type Filament = typeof filaments.$inferSelect;
export type NewFilament = typeof filaments.$inferInsert;
export type Component = typeof components.$inferSelect;
export type NewComponent = typeof components.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Print = typeof prints.$inferSelect;
export type NewPrint = typeof prints.$inferInsert;
export type ComponentUsage = typeof componentUsages.$inferSelect;
export type NewComponentUsage = typeof componentUsages.$inferInsert;
