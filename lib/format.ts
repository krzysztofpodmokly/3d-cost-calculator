import type { Filament, FilamentMaterial } from "@/db/schema";

const weightFormatter = new Intl.NumberFormat("pl-PL", {
  maximumFractionDigits: 2,
});

/** Formats a weight in grams for display, e.g. 42.37 → "42,37 g". */
export function formatWeight(grams: number): string {
  return `${weightFormatter.format(grams)} g`;
}

const lengthFormatter = new Intl.NumberFormat("pl-PL", {
  maximumFractionDigits: 2,
});

/** Formats a length in millimetres for display, e.g. 42.374 → "42,37 mm". */
export function formatLength(millimetres: number): string {
  return `${lengthFormatter.format(millimetres)} mm`;
}

const fileSizeFormatter = new Intl.NumberFormat("pl-PL", {
  maximumFractionDigits: 1,
});

/** Formats a file size in bytes for display, e.g. 1992583 → "1,9 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) return `${fileSizeFormatter.format(kilobytes)} KB`;
  return `${fileSizeFormatter.format(kilobytes / 1024)} MB`;
}

/** Formats whole minutes for display, e.g. 310 → "5 godz. 10 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} godz.`;
  return `${hours} godz. ${rest} min`;
}

const dateFormatter = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long" });

/** Formats a date without its time, e.g. "28 grudnia 2026". */
export function formatDate(date: Date): string {
  return dateFormatter.format(date);
}

const pluralRules = new Intl.PluralRules("pl-PL");

/** Formats a number of Prints for display, e.g. 2 → "2 wydruki". */
export function formatPrintCount(count: number): string {
  const category = pluralRules.select(count);
  if (category === "one") return `${count} wydruk`;
  if (category === "few") return `${count} wydruki`;
  return `${count} wydruków`;
}

/** Names a Filament for display, e.g. "Devil Design PLA, White". */
export function formatFilamentName({
  manufacturer,
  name,
  colorName,
}: Pick<Filament, "manufacturer" | "name" | "colorName">): string {
  return `${manufacturer} ${name}, ${colorName}`;
}

/** The display name of every Material, in the order the Filament form offers them. */
export const materialNames: Record<FilamentMaterial, string> = {
  PLA: "PLA",
  PETG: "PETG",
  ABS: "ABS",
  ASA: "ASA",
  TPU: "TPU",
  Other: "Inny",
};

/** Names a Material for display. */
export function formatMaterial(material: FilamentMaterial): string {
  return materialNames[material];
}
