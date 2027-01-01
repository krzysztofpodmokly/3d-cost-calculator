import { Suspense } from "react";
import type { Metadata } from "next";
import { AddProductDialog } from "@/components/product-dialog";
import { ProductTable, ProductTableSkeleton } from "@/components/product-table";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { listProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Produkty",
};

export default function ProductsPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Produkty</h1>
        <AddProductDialog />
      </div>
      <Suspense fallback={<ProductListSkeleton />}>
        <ProductList />
      </Suspense>
    </div>
  );
}

async function ProductList() {
  const products = await listProducts();

  if (products.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>Brak produktów</EmptyTitle>
          <EmptyDescription>
            Tutaj pojawią się Twoje produkty wraz z kosztami produkcji.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <AddProductDialog />
        </EmptyContent>
      </Empty>
    );
  }

  return <ProductTable products={products} />;
}

function ProductListSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Ładowanie…</span>
      <ProductTableSkeleton />
    </div>
  );
}
