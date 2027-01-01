"use client";

import Image from "next/image";
import Link from "next/link";
import {
  SortableTable,
  type SortableColumn,
} from "@/components/sortable-table";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/pricing";
import type { ProductListItem } from "@/lib/products";

function productHref({ slug }: ProductListItem) {
  return `/products/${slug}`;
}

const columns: SortableColumn<ProductListItem>[] = [
  {
    id: "name",
    header: "Nazwa",
    sortValue: ({ name }) => name,
    cell: (product) => (
      <div className="flex min-w-40 items-center gap-3">
        <Image
          src={`/images/${product.imageKey}`}
          // The name right next to it already identifies the Product.
          alt=""
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-md bg-muted object-cover"
        />
        <Link
          href={productHref(product)}
          className="rounded-sm font-medium wrap-anywhere outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {product.name}
        </Link>
      </div>
    ),
  },
  {
    id: "cost",
    header: "Koszt produktu",
    sortValue: ({ cost }) => cost,
    cell: ({ cost }) => formatPrice(cost),
    numeric: true,
  },
  {
    id: "printCount",
    header: "Liczba wydruków",
    sortValue: ({ printCount }) => printCount,
    cell: ({ printCount }) => printCount,
    numeric: true,
  },
];

/** The Products in the given order until the user sorts them. */
export function ProductTable({ products }: { products: ProductListItem[] }) {
  return (
    <SortableTable
      caption="Produkty"
      columns={columns}
      rows={products}
      rowHref={productHref}
    />
  );
}

export function ProductTableSkeleton() {
  return (
    <div className="divide-y overflow-hidden rounded-xl border">
      <div className="flex h-10 items-center justify-between gap-4 px-4">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-32" />
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-4 py-2">
          <Skeleton className="size-12 shrink-0" />
          <Skeleton className="h-5 w-32" />
          <Skeleton className="ml-auto h-5 w-16" />
        </div>
      ))}
    </div>
  );
}
