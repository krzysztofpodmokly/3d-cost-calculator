import "server-only";

import { asc, countDistinct, eq, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import {
  componentCategories,
  components,
  componentUsages,
  type Component,
} from "@/db/schema";

/** What the Component Usage form offers, with its current Catalog Price. */
export type SelectableComponent = Pick<
  Component,
  "id" | "name" | "category" | "unit" | "unitPrice"
>;

const selectableColumns = {
  id: components.id,
  name: components.name,
  category: components.category,
  unit: components.unit,
  unitPrice: components.unitPrice,
};

/** A Component as the Catalog shows it. */
export type CatalogComponent = SelectableComponent &
  Pick<
    Component,
    "specs" | "priceUpdatedAt" | "supplier" | "url" | "imageKey" | "notes"
  > & {
    /** Number of Products that use the Component. */
    productCount: number;
  };

// SQLite would sort Polish letters after "z" and capitals before the rest.
const nameCollator = new Intl.Collator("pl", { numeric: true });

/** Orders Components by category, in the order of the fixed list, and name. */
function byCategoryAndName(a: SelectableComponent, b: SelectableComponent) {
  return (
    componentCategories.indexOf(a.category) -
      componentCategories.indexOf(b.category) ||
    nameCollator.compare(a.name, b.name)
  );
}

/** Lists the Components offered for Products, leaving out Archived Components. */
export async function listSelectableComponents(): Promise<
  SelectableComponent[]
> {
  await connection();
  return getDb()
    .select(selectableColumns)
    .from(components)
    .where(isNull(components.archivedAt))
    .orderBy(asc(components.id))
    .all()
    .sort(byCategoryAndName);
}

/**
 * Lists all Components by category and name, with Archived Components separated
 * from the others.
 */
export async function listCatalogComponents(): Promise<{
  active: CatalogComponent[];
  archived: CatalogComponent[];
}> {
  await connection();
  const rows = getDb()
    .select({
      ...selectableColumns,
      specs: components.specs,
      priceUpdatedAt: components.priceUpdatedAt,
      supplier: components.supplier,
      url: components.url,
      imageKey: components.imageKey,
      notes: components.notes,
      archivedAt: components.archivedAt,
      productCount: countDistinct(componentUsages.productId),
    })
    .from(components)
    .leftJoin(componentUsages, eq(componentUsages.componentId, components.id))
    .groupBy(components.id)
    .orderBy(asc(components.id))
    .all()
    .sort(byCategoryAndName);

  const active: CatalogComponent[] = [];
  const archived: CatalogComponent[] = [];
  for (const { archivedAt, ...component } of rows) {
    (archivedAt ? archived : active).push(component);
  }
  return { active, archived };
}
