import "server-only";

import { asc } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import { componentCategories, components, type Component } from "@/db/schema";

/** A Component as the Catalog shows it. */
export type CatalogComponent = Pick<
  Component,
  | "id"
  | "name"
  | "category"
  | "unit"
  | "unitPrice"
  | "priceUpdatedAt"
  | "supplier"
  | "url"
  | "imageKey"
  | "notes"
>;

// SQLite would sort Polish letters after "z" and capitals before the rest.
const nameCollator = new Intl.Collator("pl", { numeric: true });

/** Lists all Components by category, in the order of the fixed list, and name. */
export async function listCatalogComponents(): Promise<CatalogComponent[]> {
  await connection();
  return getDb()
    .select({
      id: components.id,
      name: components.name,
      category: components.category,
      unit: components.unit,
      unitPrice: components.unitPrice,
      priceUpdatedAt: components.priceUpdatedAt,
      supplier: components.supplier,
      url: components.url,
      imageKey: components.imageKey,
      notes: components.notes,
    })
    .from(components)
    .orderBy(asc(components.id))
    .all()
    .sort(
      (a, b) =>
        componentCategories.indexOf(a.category) -
          componentCategories.indexOf(b.category) ||
        nameCollator.compare(a.name, b.name)
    );
}
