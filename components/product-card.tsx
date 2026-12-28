import Image from "next/image";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/pricing";
import type { ProductListItem } from "@/lib/products";

const pluralRules = new Intl.PluralRules("pl-PL");

function formatPrintCount(count: number): string {
  const category = pluralRules.select(count);
  if (category === "one") return `${count} wydruk`;
  if (category === "few") return `${count} wydruki`;
  return `${count} wydruków`;
}

export function ProductCard({ product }: { product: ProductListItem }) {
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-xl border bg-card text-card-foreground transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:border-ring">
      <div className="relative aspect-4/3 bg-muted">
        <Image
          src={`/images/${product.imageKey}`}
          // The name right below already identifies the Product.
          alt=""
          fill
          sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="font-medium wrap-anywhere">
          {/* The pseudo-element makes the whole card clickable. */}
          <Link
            href={`/products/${product.slug}`}
            className="outline-none after:absolute after:inset-0"
          >
            {product.name}
          </Link>
        </h2>
        <div className="mt-auto flex items-baseline justify-between gap-4 text-sm">
          <span className="text-muted-foreground">
            {formatPrintCount(product.printCount)}
          </span>
          <span className="font-medium tabular-nums">
            {formatPrice(product.cost)}
          </span>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border">
      <Skeleton className="aspect-4/3 rounded-none" />
      <div className="flex flex-col gap-2 p-4">
        <Skeleton className="h-6 w-2/3" />
        <div className="flex justify-between gap-4">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-16" />
        </div>
      </div>
    </div>
  );
}
