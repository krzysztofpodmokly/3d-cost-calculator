import "server-only";

import { asc, count, eq, isNotNull, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import { filaments, prints, type Filament } from "@/db/schema";
import { textCollator } from "@/lib/sort";

/** What the Print form shows of a Filament, with its current Catalog Price. */
export type SelectableFilament = Pick<
  Filament,
  | "id"
  | "manufacturer"
  | "name"
  | "colorName"
  | "colorHex"
  | "spoolWeight"
  | "spoolPrice"
>;

/** The columns of a `SelectableFilament`. */
export const selectableColumns = {
  id: filaments.id,
  manufacturer: filaments.manufacturer,
  name: filaments.name,
  colorName: filaments.colorName,
  colorHex: filaments.colorHex,
  spoolWeight: filaments.spoolWeight,
  spoolPrice: filaments.spoolPrice,
};

/** Orders Filaments by manufacturer, name, and color. */
function compareFilaments(a: SelectableFilament, b: SelectableFilament) {
  return (
    textCollator.compare(a.manufacturer, b.manufacturer) ||
    textCollator.compare(a.name, b.name) ||
    textCollator.compare(a.colorName, b.colorName)
  );
}

/** Lists the Filaments offered for new Prints, leaving out Archived Filaments. */
export async function listSelectableFilaments(): Promise<SelectableFilament[]> {
  await connection();
  return getDb()
    .select(selectableColumns)
    .from(filaments)
    .where(isNull(filaments.archivedAt))
    .orderBy(asc(filaments.id))
    .all()
    .sort(compareFilaments);
}

/** A Filament as the Catalog shows it. */
export type CatalogFilament = SelectableFilament &
  Pick<Filament, "material" | "url" | "priceUpdatedAt"> & {
    archived: boolean;
    /** Number of Prints that use the Filament. */
    printCount: number;
  };

/** Lists all Filaments, with Archived Filaments among the others. */
export async function listCatalogFilaments(): Promise<CatalogFilament[]> {
  await connection();
  return getDb()
    .select({
      ...selectableColumns,
      material: filaments.material,
      url: filaments.url,
      priceUpdatedAt: filaments.priceUpdatedAt,
      archived: isNotNull(filaments.archivedAt).mapWith(Boolean),
      printCount: count(prints.id),
    })
    .from(filaments)
    .leftJoin(prints, eq(prints.filamentId, filaments.id))
    .groupBy(filaments.id)
    .orderBy(asc(filaments.id))
    .all()
    .sort(compareFilaments);
}
