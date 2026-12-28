import "server-only";

import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import {
  filaments,
  prints,
  products,
  type Filament,
  type Print,
} from "@/db/schema";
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
  | "cost"
> & {
  filament: Pick<
    Filament,
    "id" | "manufacturer" | "name" | "colorName" | "colorHex"
  >;
};

export type ProductDetails = {
  id: number;
  name: string;
  description: string | null;
  imageKey: string;
  /** In the order they were added. */
  prints: PrintDetails[];
  /** Product Cost in grosze. */
  cost: number;
  /** Grams of filament used by all pieces of all Prints. */
  filamentUsed: number;
  /** Print time of all pieces of all Prints, in minutes. */
  duration: number;
};

/**
 * Reads one Product with its Prints and totals, or undefined for an unknown slug.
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
        cost: prints.cost,
        filament: {
          id: filaments.id,
          manufacturer: filaments.manufacturer,
          name: filaments.name,
          colorName: filaments.colorName,
          colorHex: filaments.colorHex,
        },
      })
      .from(prints)
      .innerJoin(filaments, eq(prints.filamentId, filaments.id))
      .where(eq(prints.productId, product.id))
      .orderBy(asc(prints.createdAt), asc(prints.id))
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
      prints: rows,
      cost: sumCosts(rows.map(({ cost }) => cost)),
      filamentUsed,
      duration,
    };
  }
);
