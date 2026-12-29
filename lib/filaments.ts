import "server-only";

import { asc, count, eq, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import { filaments, prints, type Filament } from "@/db/schema";

/** The order of Filaments wherever they are listed. */
const filamentOrder = [
  asc(filaments.manufacturer),
  asc(filaments.name),
  asc(filaments.colorName),
  asc(filaments.id),
];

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

/** Lists the Filaments offered for new Prints, leaving out Archived Filaments. */
export async function listSelectableFilaments(): Promise<SelectableFilament[]> {
  await connection();
  return getDb()
    .select(selectableColumns)
    .from(filaments)
    .where(isNull(filaments.archivedAt))
    .orderBy(...filamentOrder)
    .all();
}

/** A Filament as the Catalog shows it. */
export type CatalogFilament = SelectableFilament &
  Pick<Filament, "material" | "url" | "priceUpdatedAt"> & {
    /** Number of Prints that use the Filament. */
    printCount: number;
  };

/** Lists all Filaments, with Archived Filaments separated from the others. */
export async function listCatalogFilaments(): Promise<{
  active: CatalogFilament[];
  archived: CatalogFilament[];
}> {
  await connection();
  const rows = getDb()
    .select({
      ...selectableColumns,
      material: filaments.material,
      url: filaments.url,
      priceUpdatedAt: filaments.priceUpdatedAt,
      archivedAt: filaments.archivedAt,
      printCount: count(prints.id),
    })
    .from(filaments)
    .leftJoin(prints, eq(prints.filamentId, filaments.id))
    .groupBy(filaments.id)
    .orderBy(...filamentOrder)
    .all();

  const active: CatalogFilament[] = [];
  const archived: CatalogFilament[] = [];
  for (const { archivedAt, ...filament } of rows) {
    (archivedAt ? archived : active).push(filament);
  }
  return { active, archived };
}
