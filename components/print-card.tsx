import type { ReactNode } from "react";
import Image from "next/image";
import { ColorSwatch } from "@/components/color-swatch";
import { DeletePrintDialog } from "@/components/delete-print-dialog";
import { EditPrintDialog } from "@/components/print-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { SelectableFilament } from "@/lib/filaments";
import { formatDate, formatDuration, formatWeight } from "@/lib/format";
import {
  calculatePrintCost,
  formatPrice,
  formatPricePerKilogram,
} from "@/lib/pricing";
import { toDateInput } from "@/lib/print-form";
import type { PrintDetails } from "@/lib/products";

export function PrintCard({
  print,
  filaments,
  focusAfterRemoval,
}: {
  print: PrintDetails;
  /** The Filaments to choose from when editing. */
  filaments: SelectableFilament[];
  /** Id of the element to focus when deleting the Print removes its card. */
  focusAfterRemoval: string;
}) {
  const { filament, quantity } = print;
  // With one piece, both values would be the same.
  const perPiece = (value: string) =>
    quantity > 1 ? `${value} / szt.` : undefined;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border bg-card text-card-foreground">
      <div className="relative aspect-4/3 bg-muted">
        <Image
          src={`/images/${print.imageKey}`}
          // The name right below already identifies the Print.
          alt=""
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <h3 className="font-medium wrap-anywhere">{print.name}</h3>
        <dl className="flex flex-col gap-3 text-sm">
          <PrintRow label="Filament">
            <span className="wrap-anywhere">
              {filament.colorHex && (
                <ColorSwatch
                  color={filament.colorHex}
                  className="mr-2 align-[-1px]"
                />
              )}
              {filament.manufacturer} {filament.name}, {filament.colorName}
            </span>
          </PrintRow>
          <PrintRow label="Ilość">{quantity} szt.</PrintRow>
          <PrintRow
            label="Zużyty filament"
            details={[perPiece(formatWeight(print.filamentUsed))]}
          >
            {formatWeight(print.filamentUsed * quantity)}
          </PrintRow>
          <PrintRow
            label="Czas druku"
            details={[perPiece(formatDuration(print.duration))]}
          >
            {formatDuration(print.duration * quantity)}
          </PrintRow>
          <PrintRow
            label="Koszt"
            details={[
              perPiece(
                formatPrice(calculatePrintCost({ ...print, quantity: 1 }))
              ),
              `filament: ${formatPricePerKilogram(print.price, print.priceBasis)}`,
            ]}
          >
            {formatPrice(print.cost)}
          </PrintRow>
          <PrintRow label="Data druku">{formatDate(print.printedAt)}</PrintRow>
          {print.notes && (
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground">Notatki</dt>
              <dd className="whitespace-pre-line wrap-anywhere">
                {print.notes}
              </dd>
            </div>
          )}
        </dl>
        <div className="mt-auto flex gap-2">
          <EditPrintDialog
            print={{
              ...print,
              // Written here, as the browser may be in another time zone.
              printedAt: toDateInput(print.printedAt),
            }}
            filaments={filaments}
          />
          <DeletePrintDialog
            print={{ id: print.id, name: print.name }}
            focusAfterRemoval={focusAfterRemoval}
          />
        </div>
      </div>
    </article>
  );
}

function PrintRow({
  label,
  details = [],
  children,
}: {
  label: string;
  /** Smaller lines below the value; undefined ones are skipped. */
  details?: (string | undefined)[];
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium tabular-nums">
        {children}
        {details.map(
          (detail) =>
            detail && (
              <span
                key={detail}
                className="block text-xs font-normal text-muted-foreground"
              >
                {detail}
              </span>
            )
        )}
      </dd>
    </div>
  );
}

export function PrintCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border">
      <Skeleton className="aspect-4/3 rounded-none" />
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-52" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
    </div>
  );
}
