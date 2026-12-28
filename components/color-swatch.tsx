import { cn } from "cn";

/** A dot in a Filament's color; the text next to it names the color. */
export function ColorSwatch({
  color,
  className,
}: {
  /** Null for an unknown color, shown as an empty outline. */
  color: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-3 shrink-0 rounded-full border border-ring",
        !color && "border-dashed",
        className
      )}
      style={{ backgroundColor: color ?? undefined }}
    />
  );
}
