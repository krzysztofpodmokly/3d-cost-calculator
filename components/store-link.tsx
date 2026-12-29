import { cn } from "cn";
import { ExternalLinkIcon } from "lucide-react";

/** A link to the store page of a Catalog entry, opened in a new tab. */
export function StoreLink({
  url,
  itemName,
  className,
}: {
  url: string;
  /** Tells the links of a list apart for screen readers. */
  itemName: string;
  className?: string;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Strona sklepu: ${itemName} (otwiera się w nowej karcie)`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm text-sm underline underline-offset-4 outline-none hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      Strona sklepu
      <ExternalLinkIcon aria-hidden className="size-3.5" />
    </a>
  );
}
