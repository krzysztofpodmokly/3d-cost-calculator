import type { ReactNode } from "react";

/** A labelled value in the `<dl>` of a card. */
export function CardRow({
  label,
  details = [],
  children,
}: {
  label: string;
  /** Smaller lines below the value; undefined ones are skipped. */
  details?: (string | undefined)[];
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium tabular-nums">
        {children}
        {details.map(
          (detail) =>
            detail && (
              <span
                key={detail}
                className="block text-xs font-normal text-muted-foreground"
              >
                {detail}
              </span>
            )
        )}
      </dd>
    </div>
  );
}
