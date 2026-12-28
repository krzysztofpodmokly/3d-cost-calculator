import "server-only";

import { asc, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import { filaments, type Filament } from "@/db/schema";

/** A Filament offered for new Prints, with its current Catalog Price. */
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

/** Lists the Filaments offered for new Prints, leaving out Archived Filaments. */
export async function listSelectableFilaments(): Promise<SelectableFilament[]> {
  await connection();
  return getDb()
    .select({
      id: filaments.id,
      manufacturer: filaments.manufacturer,
      name: filaments.name,
      colorName: filaments.colorName,
      colorHex: filaments.colorHex,
      spoolWeight: filaments.spoolWeight,
      spoolPrice: filaments.spoolPrice,
    })
    .from(filaments)
    .where(isNull(filaments.archivedAt))
    .orderBy(
      asc(filaments.manufacturer),
      asc(filaments.name),
      asc(filaments.colorName),
      asc(filaments.id)
    )
    .all();
}
