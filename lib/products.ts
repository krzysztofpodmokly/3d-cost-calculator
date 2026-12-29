import "server-only";

import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import {
  components,
  componentUsages,
  filaments,
  prints,
  products,
  type Component,
  type ComponentUsage,
  type Print,
} from "@/db/schema";
import { selectableColumns, type SelectableFilament } from "@/lib/filaments";
import { sumCosts } from "@/lib/pricing";

export type ProductListItem = {
  id: number;
  name: string;
  slug: string;
  imageKey: string;
  printCount: number;
  /** Product Cost in grosze. */
  cost: number;
};

/** Lists all Products, newest first. */
export async function listProducts(): Promise<ProductListItem[]> {
  // Without this the synchronous queries would run once, during the build.
  await connection();
  const db = getDb();
  const rows = db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      imageKey: products.imageKey,
    })
    .from(products)
    .orderBy(desc(products.createdAt), desc(products.id))
    .all();

  const printCosts = costsByProduct(
    db
      .select({ productId: prints.productId, cost: prints.cost })
      .from(prints)
      .all()
  );
  const usageCosts = costsByProduct(
    db
      .select({
        productId: componentUsages.productId,
        cost: componentUsages.cost,
      })
      .from(componentUsages)
      .all()
  );

  return rows.map((product) => {
    const ofPrints = printCosts.get(product.id) ?? [];
    const ofUsages = usageCosts.get(product.id) ?? [];
    return {
      ...product,
      printCount: ofPrints.length,
      cost: sumCosts([...ofPrints, ...ofUsages]),
    };
  });
}

function costsByProduct(
  rows: { productId: number; cost: number }[]
): Map<number, number[]> {
  const byProduct = new Map<number, number[]>();
  for (const { productId, cost } of rows) {
    const costs = byProduct.get(productId);
    if (costs) costs.push(cost);
    else byProduct.set(productId, [cost]);
  }
  return byProduct;
}

/** A Print with what its card shows; `cost` covers all pieces. */
export type PrintDetails = Pick<
  Print,
  | "id"
  | "name"
  | "imageKey"
  | "quantity"
  | "filamentUsed"
  | "duration"
  | "printedAt"
  | "notes"
  | "price"
  | "priceBasis"
  | "priceOverridden"
  | "cost"
> & {
  /** With its current Catalog Price, not the one the Print was costed with. */
  filament: SelectableFilament;
};

/** A Component Usage with what its card shows, at the price it was recorded with. */
export type ComponentUsageDetails = Pick<
  ComponentUsage,
  "id" | "quantity" | "unit" | "unitPrice" | "cost"
> & {
  /** As it is in the Catalog now. */
  component: Pick<Component, "name" | "imageKey">;
};

export type ProductDetails = {
  id: number;
  name: string;
  description: string | null;
  imageKey: string;
  /**
   * The Project File's original name and its size in bytes. The key changes
   * whenever the file is replaced.
   */
  projectFile: { key: string; name: string; size: number } | null;
  /** In the order they were added. */
  prints: PrintDetails[];
  /** In the order they were added. */
  componentUsages: ComponentUsageDetails[];
  /** Sum of the Print Costs in grosze. */
  printsCost: number;
  /** Sum of the Component Usage costs in grosze. */
  componentsCost: number;
  /** Product Cost in grosze: both subtotals together. */
  cost: number;
  /** Grams of filament used by all pieces of all Prints. */
  filamentUsed: number;
  /** Print time of all pieces of all Prints, in minutes. */
  duration: number;
};

/**
 * Reads one Product with its Prints, Component Usages, and totals, or undefined for an unknown slug.
 * Cached per request, because the page and its metadata both need it.
 */
export const getProduct = cache(
  async (slug: string): Promise<ProductDetails | undefined> => {
    await connection();
    const db = getDb();
    const row = db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        imageKey: products.imageKey,
        projectFileKey: products.projectFileKey,
        projectFileName: products.projectFileName,
        projectFileSize: products.projectFileSize,
      })
      .from(products)
      .where(eq(products.slug, slug))
      .get();
    if (!row) return undefined;
    const { projectFileKey, projectFileName, projectFileSize, ...product } =
      row;

    const rows: PrintDetails[] = db
      .select({
        id: prints.id,
        name: prints.name,
        imageKey: prints.imageKey,
        quantity: prints.quantity,
        filamentUsed: prints.filamentUsed,
        duration: prints.duration,
        printedAt: prints.printedAt,
        notes: prints.notes,
        price: prints.price,
        priceBasis: prints.priceBasis,
        priceOverridden: prints.priceOverridden,
        cost: prints.cost,
        filament: selectableColumns,
      })
      .from(prints)
      .innerJoin(filaments, eq(prints.filamentId, filaments.id))
      .where(eq(prints.productId, product.id))
      .orderBy(asc(prints.createdAt), asc(prints.id))
      .all();

    const usages: ComponentUsageDetails[] = db
      .select({
        id: componentUsages.id,
        quantity: componentUsages.quantity,
        unit: componentUsages.unit,
        unitPrice: componentUsages.unitPrice,
        cost: componentUsages.cost,
        component: { name: components.name, imageKey: components.imageKey },
      })
      .from(componentUsages)
      .innerJoin(components, eq(componentUsages.componentId, components.id))
      .where(eq(componentUsages.productId, product.id))
      .orderBy(asc(componentUsages.createdAt), asc(componentUsages.id))
      .all();

    const printsCost = sumCosts(rows.map(({ cost }) => cost));
    const componentsCost = sumCosts(usages.map(({ cost }) => cost));

    // Weight and duration are stored per piece; the stored cost covers all pieces.
    let filamentUsed = 0;
    let duration = 0;
    for (const print of rows) {
      filamentUsed += print.filamentUsed * print.quantity;
      duration += print.duration * print.quantity;
    }

    return {
      ...product,
      projectFile:
        projectFileKey !== null &&
        projectFileName !== null &&
        projectFileSize !== null
          ? {
              key: projectFileKey,
              name: projectFileName,
              size: projectFileSize,
            }
          : null,
      prints: rows,
      componentUsages: usages,
      printsCost,
      componentsCost,
      cost: sumCosts([printsCost, componentsCost]),
      filamentUsed,
      duration,
    };
  }
);
