// Applies migrations and fills an empty local database with sample data.
// Refuses to run when any data already exists, so it never overwrites real records.

import { readFile } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "../db/schema";
import { calculatePrintCost, calculateUsageCost } from "../lib/pricing";
import { slugify } from "../lib/slug";
import { deleteFile, saveFile } from "../lib/storage";

const { components, componentUsages, filaments, prints, products } = schema;

const sqlite = new Database(process.env.DATABASE_URL ?? "data.db");
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

const db = drizzle(sqlite, { schema });

migrate(db, {
  migrationsFolder: path.resolve(import.meta.dirname, "../drizzle"),
});

const hasData =
  db.select({ id: components.id }).from(components).limit(1).get() ??
  db.select({ id: filaments.id }).from(filaments).limit(1).get() ??
  db.select({ id: products.id }).from(products).limit(1).get() ??
  db.select({ id: prints.id }).from(prints).limit(1).get() ??
  db.select({ id: componentUsages.id }).from(componentUsages).limit(1).get();

if (hasData) {
  console.log("Database already contains data; seed skipped.");
  sqlite.close();
  process.exit(0);
}

const savedKeys: string[] = [];

async function saveImage(name: string) {
  const image = await readFile(
    path.resolve(import.meta.dirname, "seed-images", name)
  );
  const { key } = await saveFile(image, "png");
  savedKeys.push(key);
  return key;
}

async function seed() {
  try {
    // Files are saved first because the transaction is synchronous.
    insertSampleData({
      product: await saveImage("product.png"),
      base: await saveImage("base.png"),
      diffuser: await saveImage("diffuser.png"),
      clip: await saveImage("clip.png"),
      ledStrip: await saveImage("led-strip.png"),
    });
    console.log(
      "Seeded sample filaments, components, a product, prints, and component usages."
    );
  } catch (error) {
    await Promise.all(savedKeys.map(deleteFile));
    throw error;
  } finally {
    sqlite.close();
  }
}

void seed();

function insertSampleData(
  imageKeys: Record<
    "product" | "base" | "diffuser" | "clip" | "ledStrip",
    string
  >
) {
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

    const [ledStrip, powerSupply, wagoConnector] = tx
      .insert(components)
      .values([
        {
          name: "COB LED strip 12 V, warm white",
          category: "led_strip",
          specs: {
            voltage: 12,
            kind: "cob",
            ledsPerMeter: 320,
            lightColor: "warm",
            powerPerMeter: 10,
            width: 8,
          },
          unit: "m",
          unitPrice: 2490,
          supplier: "Botland",
          imageKey: imageKeys.ledStrip,
          notes: "Can be cut every 2.5 cm.",
        },
        {
          name: "Power supply 12 V 60 W",
          category: "power_supply",
          specs: { outputVoltage: 12, power: 60, protectionRating: "IP20" },
          unit: "pcs",
          unitPrice: 5900,
        },
        {
          name: "WAGO 221-412",
          category: "connector",
          unit: "pcs",
          unitPrice: 219,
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
          imageKey: imageKeys.product,
        },
      ])
      .returning()
      .all();

    // Snapshot the current catalog price into each print.
    const fromCatalog = (
      filament: schema.Filament,
      filamentUsed: number,
      quantity = 1
    ): Pick<
      schema.NewPrint,
      | "filamentId"
      | "filamentUsed"
      | "quantity"
      | "price"
      | "priceBasis"
      | "cost"
    > => ({
      filamentId: filament.id,
      filamentUsed,
      quantity,
      price: filament.spoolPrice,
      priceBasis: filament.spoolWeight,
      cost: calculatePrintCost({
        filamentUsed,
        quantity,
        price: filament.spoolPrice,
        priceBasis: filament.spoolWeight,
      }),
    });

    tx.insert(prints)
      .values([
        {
          name: "Turtle outline base",
          productId: cafeSign.id,
          imageKey: imageKeys.base,
          duration: 310,
          ...fromCatalog(blackPetg, 136.5),
        },
        {
          name: "Turtle diffuser",
          productId: cafeSign.id,
          imageKey: imageKeys.diffuser,
          duration: 185,
          ...fromCatalog(transparentPetg, 42.37),
        },
        {
          name: "Wall mounting clip",
          productId: cafeSign.id,
          imageKey: imageKeys.clip,
          duration: 18,
          ...fromCatalog(whitePla, 8.2, 4),
        },
      ])
      .run();

    const usageOf = (
      { id, unit, unitPrice }: schema.Component,
      quantity: number
    ): schema.NewComponentUsage => ({
      productId: cafeSign.id,
      componentId: id,
      quantity,
      unit,
      unitPrice,
      cost: calculateUsageCost({ quantity, unitPrice }),
    });

    tx.insert(componentUsages)
      .values([
        usageOf(ledStrip, 2.35),
        usageOf(powerSupply, 1),
        usageOf(wagoConnector, 3),
      ])
      .run();
  });
}
