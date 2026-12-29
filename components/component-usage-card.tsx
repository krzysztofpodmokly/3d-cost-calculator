import Image from "next/image";
import { CardRow } from "@/components/card-row";
import { EditComponentUsageDialog } from "@/components/component-usage-dialog";
import { DeleteComponentUsageDialog } from "@/components/delete-component-usage-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatQuantity, formatUnitPrice } from "@/lib/format";
import { formatPrice } from "@/lib/pricing";
import type { ComponentUsageDetails } from "@/lib/products";

export function ComponentUsageCard({
  usage,
  focusAfterRemoval,
}: {
  usage: ComponentUsageDetails;
  /** Id of the element to focus when deleting the record removes its card. */
  focusAfterRemoval: string;
}) {
  const { component } = usage;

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
        <h3 className="min-w-0 font-medium wrap-anywhere">{component.name}</h3>
      </div>
      <dl className="flex flex-col gap-2 text-sm">
        <CardRow label="Ilość">
          {formatQuantity(usage.quantity, usage.unit)}
        </CardRow>
        <CardRow label="Cena">
          {formatUnitPrice(usage.unitPrice, usage.unit)}
        </CardRow>
        <CardRow label="Koszt">{formatPrice(usage.cost)}</CardRow>
      </dl>
      <div className="mt-auto flex gap-2">
        <EditComponentUsageDialog usage={usage} />
        <DeleteComponentUsageDialog
          usage={usage}
          focusAfterRemoval={focusAfterRemoval}
        />
      </div>
    </article>
  );
}

export function ComponentUsageCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="flex items-start gap-4">
        <Skeleton className="size-20 shrink-0 rounded-lg" />
        <Skeleton className="h-6 w-2/3" />
      </div>
      <Skeleton className="h-19" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-20" />
      </div>
    </div>
  );
}
