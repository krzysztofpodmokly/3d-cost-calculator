import "server-only";

import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import { prints, products } from "@/db/schema";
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

  const costsByProduct = new Map<number, number[]>();
  for (const { productId, cost } of db
    .select({ productId: prints.productId, cost: prints.cost })
    .from(prints)
    .all()) {
    const costs = costsByProduct.get(productId);
    if (costs) costs.push(cost);
    else costsByProduct.set(productId, [cost]);
  }

  return rows.map((product) => {
    const costs = costsByProduct.get(product.id) ?? [];
    return { ...product, printCount: costs.length, cost: sumCosts(costs) };
  });
}

export type ProductDetails = {
  id: number;
  name: string;
  description: string | null;
  imageKey: string;
  printCount: number;
  /** Product Cost in grosze. */
  cost: number;
  /** Grams of filament used by all pieces of all Prints. */
  filamentUsed: number;
  /** Print time of all pieces of all Prints, in minutes. */
  duration: number;
};

/**
 * Reads one Product with its totals, or undefined for an unknown slug.
 * Cached per request, because the page and its metadata both need it.
 */
export const getProduct = cache(
  async (slug: string): Promise<ProductDetails | undefined> => {
    await connection();
    const db = getDb();
    const product = db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        imageKey: products.imageKey,
      })
      .from(products)
      .where(eq(products.slug, slug))
      .get();
    if (!product) return undefined;

    const rows = db
      .select({
        quantity: prints.quantity,
        filamentUsed: prints.filamentUsed,
        duration: prints.duration,
        cost: prints.cost,
      })
      .from(prints)
      .where(eq(prints.productId, product.id))
      .all();

    // Weight and duration are stored per piece; the stored cost covers all pieces.
    let filamentUsed = 0;
    let duration = 0;
    for (const print of rows) {
      filamentUsed += print.filamentUsed * print.quantity;
      duration += print.duration * print.quantity;
    }

    return {
      ...product,
      printCount: rows.length,
      cost: sumCosts(rows.map(({ cost }) => cost)),
      filamentUsed,
      duration,
    };
  }
);
