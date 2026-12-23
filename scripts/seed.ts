// Applies migrations and fills an empty local database with sample data.
// Refuses to run when any data already exists, so it never overwrites real records.

import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "../db/schema";
import { calculatePrintCost } from "../lib/pricing";
import { slugify } from "../lib/slug";

const { filaments, prints, products } = schema;

const sqlite = new Database(process.env.DATABASE_URL ?? "data.db");
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

const db = drizzle(sqlite, { schema });

migrate(db, {
  migrationsFolder: path.resolve(import.meta.dirname, "../drizzle"),
});

const hasData =
  db.select({ id: filaments.id }).from(filaments).limit(1).get() ??
  db.select({ id: products.id }).from(products).limit(1).get() ??
  db.select({ id: prints.id }).from(prints).limit(1).get();

if (hasData) {
  console.log("Database already contains data; seed skipped.");
  sqlite.close();
  process.exit(0);
}

db.transaction((tx) => {
  const [whitePla, blackPetg, transparentPetg] = tx
    .insert(filaments)
    .values([
      {
        manufacturer: "Devil Design",
        name: "PLA",
        material: "PLA",
        colorName: "White",
        colorHex: "#ffffff",
        spoolWeight: 1000,
        spoolPrice: 8900,
      },
      {
        manufacturer: "Spectrum",
        name: "PETG Premium",
        material: "PETG",
        colorName: "Deep Black",
        colorHex: "#111111",
        spoolWeight: 1000,
        spoolPrice: 9900,
      },
      {
        manufacturer: "Fiberlogy",
        name: "Easy PETG",
        material: "PETG",
        colorName: "Pure Transparent",
        spoolWeight: 850,
        spoolPrice: 8490,
      },
    ])
    .returning()
    .all();

  const [cafeSign] = tx
    .insert(products)
    .values([
      {
        name: "Kawiarnia Żółw",
        slug: slugify("Kawiarnia Żółw"),
        description: "Cafe logo neon with a turtle outline.",
      },
    ])
    .returning()
    .all();

  // Snapshot the current catalog price into each print.
  const fromCatalog = (
    filament: schema.Filament,
    filamentUsed: number
  ): Pick<
    schema.NewPrint,
    "filamentId" | "filamentUsed" | "price" | "priceBasis" | "cost"
  > => ({
    filamentId: filament.id,
    filamentUsed,
    price: filament.spoolPrice,
    priceBasis: filament.spoolWeight,
    cost: calculatePrintCost(
      filamentUsed,
      filament.spoolPrice,
      filament.spoolWeight
    ),
  });

  tx.insert(prints)
    .values([
      {
        name: "Turtle outline base",
        productId: cafeSign.id,
        duration: 310,
        ...fromCatalog(blackPetg, 136.5),
      },
      {
        name: "Turtle diffuser",
        productId: cafeSign.id,
        duration: 185,
        ...fromCatalog(transparentPetg, 42.37),
      },
      {
        name: "Turtle diffuser (failed)",
        productId: cafeSign.id,
        duration: 40,
        notes: "Detached from the bed after 40 minutes.",
        ...fromCatalog(transparentPetg, 9.8),
      },
      {
        name: "Calibration cube",
        duration: 18,
        ...fromCatalog(whitePla, 8.2),
      },
    ])
    .run();
});

console.log("Seeded sample filaments, a product, and prints.");
sqlite.close();
