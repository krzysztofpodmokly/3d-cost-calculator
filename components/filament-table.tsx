"use client";

import { useState } from "react";
import { ColorSwatch } from "@/components/color-swatch";
import { FilamentRowMenu } from "@/components/filament-row-menu";
import {
  SortableTable,
  type SortableColumn,
} from "@/components/sortable-table";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { CatalogFilament } from "@/lib/filaments";
import { formatDate, formatMaterial, formatWeight } from "@/lib/format";
import {
  formatPrice,
  formatPricePerKilogram,
  pricePerGram,
} from "@/lib/pricing";

const showArchivedId = "show-archived-filaments";

const columns: SortableColumn<CatalogFilament>[] = [
  {
    id: "name",
    header: "Nazwa",
    sortValue: ({ manufacturer, name }) => [manufacturer, name],
    cell: ({ manufacturer, name, archived }) => (
      <div className="min-w-32">
        <span className="font-medium wrap-anywhere">
          {manufacturer} {name}
        </span>
        {archived && <span className="block text-xs">Zarchiwizowany</span>}
      </div>
    ),
  },
  {
    id: "material",
    header: "Materiał",
    sortValue: ({ material }) => formatMaterial(material),
    cell: ({ material }) => formatMaterial(material),
  },
  {
    id: "color",
    header: "Kolor",
    sortValue: ({ colorName }) => colorName,
    cell: ({ colorName, colorHex }) => (
      <>
        <ColorSwatch color={colorHex} className="mr-2 align-[-1px]" />
        {colorName}
      </>
    ),
  },
  {
    id: "pricePerKilogram",
    header: "Cena za kg",
    sortValue: ({ spoolPrice, spoolWeight }) =>
      pricePerGram(spoolPrice, spoolWeight),
    cell: ({ spoolPrice, spoolWeight }) =>
      formatPricePerKilogram(spoolPrice, spoolWeight),
    numeric: true,
  },
  {
    id: "spoolPrice",
    header: "Cena szpuli",
    sortValue: ({ spoolPrice }) => spoolPrice,
    cell: ({ spoolPrice }) => formatPrice(spoolPrice),
    numeric: true,
  },
  {
    id: "spoolWeight",
    header: "Waga szpuli",
    sortValue: ({ spoolWeight }) => spoolWeight,
    cell: ({ spoolWeight }) => formatWeight(spoolWeight),
    numeric: true,
  },
  {
    id: "printCount",
    header: "Liczba wydruków",
    sortValue: ({ printCount }) => printCount,
    cell: ({ printCount }) => printCount,
    numeric: true,
  },
  {
    id: "priceUpdatedAt",
    header: "Cena z dnia",
    sortValue: ({ priceUpdatedAt }) => priceUpdatedAt,
    cell: ({ priceUpdatedAt }) => formatDate(priceUpdatedAt),
    numeric: true,
  },
];

/** The Filaments, with the archived ones hidden until the user asks for them. */
export function FilamentTable({
  filaments,
  focusAfterRemoval,
}: {
  filaments: CatalogFilament[];
  /** Id of the element to focus when deleting a Filament removes its row. */
  focusAfterRemoval: string;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const active = filaments.filter(({ archived }) => !archived);
  const hasArchived = active.length < filaments.length;
  // The switch is gone, so it must be off when it comes back.
  if (!hasArchived && showArchived) setShowArchived(false);
  const rows = showArchived ? filaments : active;

  return (
    <div className="flex flex-col gap-4">
      {hasArchived && (
        <Label className="self-end">
          <Switch
            id={showArchivedId}
            checked={showArchived}
            onCheckedChange={setShowArchived}
          />
          Pokaż zarchiwizowane
        </Label>
      )}
      {rows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Brak aktywnych filamentów</EmptyTitle>
            <EmptyDescription>
              Wszystkie filamenty są zarchiwizowane.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <SortableTable
          caption="Filamenty"
          columns={columns}
          rows={rows}
          initialSort={{ columnId: "name", direction: "ascending" }}
          isDimmed={({ archived }) => archived}
          rowActions={(filament) => (
            <FilamentRowMenu
              filament={filament}
              focusAfterArchiving={showArchivedId}
              focusAfterRemoval={focusAfterRemoval}
            />
          )}
        />
      )}
    </div>
  );
}

export function FilamentTableSkeleton() {
  return (
    <div className="divide-y overflow-hidden rounded-xl border">
      <div className="flex h-10 items-center justify-between gap-4 px-4">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-32" />
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex h-12 items-center gap-4 px-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="ml-auto h-5 w-24" />
          <Skeleton className="size-8 shrink-0" />
        </div>
      ))}
    </div>
  );
}
