import Image from "next/image";
import { ArchiveComponentButton } from "@/components/archive-component-button";
import { CardRow } from "@/components/card-row";
import { EditComponentDialog } from "@/components/component-dialog";
import { DeleteComponentDialog } from "@/components/delete-component-dialog";
import { StoreLink } from "@/components/store-link";
import { Skeleton } from "@/components/ui/skeleton";
import type { CatalogComponent } from "@/lib/components";
import {
  componentCategoryNames,
  formatDate,
  formatProductCount,
  formatUnitPrice,
} from "@/lib/format";

export function ComponentCard({
  component,
  archived = false,
  heading: Heading,
  focusAfterRemoval,
}: {
  component: CatalogComponent;
  archived?: boolean;
  /** The level that fits the section the card is in. */
  heading: "h2" | "h3";
  /** Id of the element to focus when deleting the Component removes its card. */
  focusAfterRemoval: string;
}) {
  const { id, name, productCount } = component;

  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex items-start gap-4">
        {component.imageKey && (
          <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-muted">
            <Image
              src={`/images/${component.imageKey}`}
              // The name next to it already identifies the Component.
              alt=""
              fill
              sizes="80px"
              className="object-cover"
            />
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <Heading className="font-medium wrap-anywhere">{name}</Heading>
          <p className="text-sm text-muted-foreground">
            {componentCategoryNames[component.category]}
          </p>
        </div>
      </div>
      <dl className="flex flex-col gap-2 text-sm">
        <CardRow label="Cena">
          {formatUnitPrice(component.unitPrice, component.unit)}
        </CardRow>
        <CardRow label="Cena z dnia">
          {formatDate(component.priceUpdatedAt)}
        </CardRow>
        <CardRow label="Użycie">{formatProductCount(productCount)}</CardRow>
        {component.supplier && (
          <CardRow label="Dostawca">
            <span className="wrap-anywhere">{component.supplier}</span>
          </CardRow>
        )}
        {component.notes && (
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground">Notatki</dt>
            <dd className="whitespace-pre-line wrap-anywhere">
              {component.notes}
            </dd>
          </div>
        )}
      </dl>
      {productCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {archived
            ? "Nie można go usunąć, bo używają go produkty."
            : "Używają go produkty, więc można go tylko zarchiwizować."}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <EditComponentDialog component={component} />
        <ArchiveComponentButton id={id} name={name} archived={archived} />
        {productCount === 0 && (
          <DeleteComponentDialog
            component={{ id, name }}
            focusAfterRemoval={focusAfterRemoval}
          />
        )}
        {component.url && (
          <StoreLink url={component.url} itemName={name} className="ml-auto" />
        )}
      </div>
    </article>
  );
}

export function ComponentCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="flex items-start gap-4">
        <Skeleton className="size-20 shrink-0 rounded-lg" />
        <div className="flex flex-1 flex-col gap-1">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-5 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-26" />
      <Skeleton className="h-8 w-24" />
    </div>
  );
}
