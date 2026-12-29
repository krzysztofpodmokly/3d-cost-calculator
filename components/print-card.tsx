import Image from "next/image";
import { CardRow } from "@/components/card-row";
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
        <div className="flex flex-col items-start gap-2">
          <h3 className="font-medium wrap-anywhere">{print.name}</h3>
          {print.priceOverridden && (
            <p className="rounded-full border px-2 py-0.5 text-xs">
              Własna cena filamentu
            </p>
          )}
        </div>
        <dl className="flex flex-col gap-3 text-sm">
          <CardRow label="Filament">
            <span className="wrap-anywhere">
              {filament.colorHex && (
                <ColorSwatch
                  color={filament.colorHex}
                  className="mr-2 align-[-1px]"
                />
              )}
              {filament.manufacturer} {filament.name}, {filament.colorName}
            </span>
          </CardRow>
          <CardRow label="Ilość">{quantity} szt.</CardRow>
          <CardRow
            label="Zużyty filament"
            details={[perPiece(formatWeight(print.filamentUsed))]}
          >
            {formatWeight(print.filamentUsed * quantity)}
          </CardRow>
          <CardRow
            label="Czas druku"
            details={[perPiece(formatDuration(print.duration))]}
          >
            {formatDuration(print.duration * quantity)}
          </CardRow>
          <CardRow
            label="Koszt"
            details={[
              perPiece(
                formatPrice(calculatePrintCost({ ...print, quantity: 1 }))
              ),
              `filament: ${formatPricePerKilogram(print.price, print.priceBasis)}`,
            ]}
          >
            {formatPrice(print.cost)}
          </CardRow>
          <CardRow label="Data druku">{formatDate(print.printedAt)}</CardRow>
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
