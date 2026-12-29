import { ExternalLinkIcon } from "lucide-react";
import { ArchiveFilamentButton } from "@/components/archive-filament-button";
import { CardRow } from "@/components/card-row";
import { ColorSwatch } from "@/components/color-swatch";
import { DeleteFilamentDialog } from "@/components/delete-filament-dialog";
import { EditFilamentDialog } from "@/components/filament-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { CatalogFilament } from "@/lib/filaments";
import {
  formatDate,
  formatFilamentName,
  formatMaterial,
  formatPrintCount,
  formatWeight,
} from "@/lib/format";
import { formatPrice, formatPricePerKilogram } from "@/lib/pricing";

export function FilamentCard({
  filament,
  archived = false,
  heading: Heading,
  focusAfterRemoval,
}: {
  filament: CatalogFilament;
  archived?: boolean;
  /** The level that fits the section the card is in. */
  heading: "h2" | "h3";
  /** Id of the element to focus when deleting the Filament removes its card. */
  focusAfterRemoval: string;
}) {
  const { id, printCount } = filament;
  const fullName = formatFilamentName(filament);

  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex flex-col gap-1">
        <Heading className="font-medium wrap-anywhere">
          {filament.manufacturer} {filament.name}
        </Heading>
        <p className="text-sm wrap-anywhere">
          <ColorSwatch
            color={filament.colorHex}
            className="mr-2 align-[-1px]"
          />
          {filament.colorName}
        </p>
      </div>
      <dl className="flex flex-col gap-2 text-sm">
        <CardRow label="Materiał">{formatMaterial(filament.material)}</CardRow>
        <CardRow label="Cena szpuli">
          {formatPrice(filament.spoolPrice)}
        </CardRow>
        <CardRow label="Waga szpuli">
          {formatWeight(filament.spoolWeight)}
        </CardRow>
        <CardRow label="Cena za kg">
          {formatPricePerKilogram(filament.spoolPrice, filament.spoolWeight)}
        </CardRow>
        <CardRow label="Cena z dnia">
          {formatDate(filament.priceUpdatedAt)}
        </CardRow>
        <CardRow label="Użycie">{formatPrintCount(printCount)}</CardRow>
      </dl>
      {printCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {archived
            ? "Nie można go usunąć, bo używają go wydruki."
            : "Używają go wydruki, więc można go tylko zarchiwizować."}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <EditFilamentDialog filament={filament} />
        <ArchiveFilamentButton id={id} name={fullName} archived={archived} />
        {printCount === 0 && (
          <DeleteFilamentDialog
            filament={{ id, name: fullName }}
            focusAfterRemoval={focusAfterRemoval}
          />
        )}
        {filament.url && (
          <a
            href={filament.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Strona sklepu: ${fullName} (otwiera się w nowej karcie)`}
            className="ml-auto inline-flex items-center gap-1.5 rounded-sm text-sm underline underline-offset-4 outline-none hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Strona sklepu
            <ExternalLinkIcon aria-hidden className="size-3.5" />
          </a>
        )}
      </div>
    </article>
  );
}

export function FilamentCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-5 w-1/3" />
      </div>
      <Skeleton className="h-40" />
      <Skeleton className="h-8 w-24" />
    </div>
  );
}
