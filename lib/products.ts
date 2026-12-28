import "server-only";

import { desc } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import { prints, products } from "@/db/schema";
import { sumCosts } from "@/lib/pricing";

export type ProductListItem = {
  id: number;
  name: string;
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
