import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cn } from "cn";
import { ComponentUsageCard } from "@/components/component-usage-card";
import { AddComponentUsageDialog } from "@/components/component-usage-dialog";
import { DeleteProductDialog } from "@/components/delete-product-dialog";
import { PrintCard } from "@/components/print-card";
import { AddPrintDialog } from "@/components/print-dialog";
import { EditProductDialog } from "@/components/product-dialog";
import { ProjectFileSection } from "@/components/project-file-section";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { listSelectableComponents } from "@/lib/components";
import { listSelectableFilaments } from "@/lib/filaments";
import { formatDuration, formatWeight } from "@/lib/format";
import { formatPrice } from "@/lib/pricing";
import { getProduct } from "@/lib/products";

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  return { title: product.name };
}

export default async function ProductPage({
  params,
}: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const [filaments, components] = await Promise.all([
    listSelectableFilaments(),
    listSelectableComponents(),
  ]);
  // Unique, as Next.js may keep other Product pages hidden in the document.
  const addPrintId = `add-print-${product.id}`;
  const addComponentUsageId = `add-component-usage-${product.id}`;

  return (
    <div className="grid content-start gap-6 p-4 md:p-6 lg:grid-cols-2">
      <div className="relative aspect-4/3 overflow-hidden rounded-xl border bg-muted">
        <Image
          src={`/images/${product.imageKey}`}
          // The heading already identifies the Product.
          alt=""
          fill
          preload
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight wrap-anywhere">
              {product.name}
            </h1>
            <div className="flex gap-2">
              <EditProductDialog
                product={{
                  id: product.id,
                  name: product.name,
                  description: product.description,
                  imageKey: product.imageKey,
                }}
              />
              <DeleteProductDialog
                product={{ id: product.id, name: product.name }}
              />
            </div>
          </div>
          {product.description && (
            <p className="whitespace-pre-line text-muted-foreground wrap-anywhere">
              {product.description}
            </p>
          )}
        </div>
        <section
          aria-labelledby="summary-heading"
          className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground"
        >
          <h2 id="summary-heading" className="font-medium">
            Podsumowanie
          </h2>
          <dl className="flex flex-col gap-3 text-sm">
            <SummaryRow
              label="Wydruki"
              value={formatPrice(product.printsCost)}
            />
            <SummaryRow
              label="Komponenty"
              value={formatPrice(product.componentsCost)}
            />
            <SummaryRow
              label="Koszt produktu"
              value={formatPrice(product.cost)}
              total
            />
            <SummaryRow
              label="Zużyty filament"
              value={formatWeight(product.filamentUsed)}
            />
            <SummaryRow
              label="Czas druku"
              value={formatDuration(product.duration)}
            />
          </dl>
        </section>
        <ProjectFileSection productId={product.id} file={product.projectFile} />
      </div>
      <section
        aria-labelledby="prints-heading"
        className="flex flex-col gap-4 lg:col-span-2"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="prints-heading" className="text-lg font-semibold">
            Wydruki
          </h2>
          <AddPrintDialog
            id={addPrintId}
            productId={product.id}
            filaments={filaments}
          />
        </div>
        {product.prints.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Brak wydruków</EmptyTitle>
              <EmptyDescription>
                Tutaj pojawią się wydruki tego produktu wraz z kosztami.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AddPrintDialog
                productId={product.id}
                filaments={filaments}
                // The first Print replaces the empty state.
                focusAfterRemoval={addPrintId}
              />
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {product.prints.map((print) => (
              <li key={print.id}>
                <PrintCard
                  print={print}
                  filaments={filaments}
                  focusAfterRemoval={addPrintId}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        aria-labelledby="components-heading"
        className="flex flex-col gap-4 lg:col-span-2"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="components-heading" className="text-lg font-semibold">
            Komponenty
          </h2>
          <AddComponentUsageDialog
            id={addComponentUsageId}
            productId={product.id}
            components={components}
          />
        </div>
        {product.componentUsages.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Brak komponentów</EmptyTitle>
              <EmptyDescription>
                Tutaj pojawią się taśmy LED, zasilacze i inne komponenty użyte w
                tym produkcie wraz z kosztami.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AddComponentUsageDialog
                productId={product.id}
                components={components}
                // The first Component Usage replaces the empty state.
                focusAfterRemoval={addComponentUsageId}
              />
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {product.componentUsages.map((usage) => (
              <li key={usage.id}>
                <ComponentUsageCard
                  usage={usage}
                  focusAfterRemoval={addComponentUsageId}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  total = false,
}: {
  label: string;
  value: string;
  /** Sets the row apart as the sum of the ones above it. */
  total?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4",
        total && "border-t pt-3 text-base"
      )}
    >
      <dt className={total ? "font-medium" : "text-muted-foreground"}>
        {label}
      </dt>
      <dd
        className={cn("tabular-nums", total ? "font-semibold" : "font-medium")}
      >
        {value}
      </dd>
    </div>
  );
}
