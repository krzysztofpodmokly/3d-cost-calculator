const weightFormatter = new Intl.NumberFormat("pl-PL", {
  maximumFractionDigits: 2,
});

/** Formats a weight in grams for display, e.g. 42.37 → "42,37 g". */
export function formatWeight(grams: number): string {
  return `${weightFormatter.format(grams)} g`;
}

/** Formats whole minutes for display, e.g. 310 → "5 godz. 10 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} godz.`;
  return `${hours} godz. ${rest} min`;
}
