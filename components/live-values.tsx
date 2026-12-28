import type { ReactNode } from "react";

/** A box in a form with values that follow what is typed. */
export function LiveValues({ children }: { children: ReactNode }) {
  return (
    <dl className="flex flex-col gap-2 rounded-lg border bg-muted/50 p-3">
      {children}
    </dl>
  );
}

export function LiveValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium wrap-anywhere tabular-nums">
        {value}
      </dd>
    </div>
  );
}
