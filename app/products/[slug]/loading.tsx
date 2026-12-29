import { ComponentUsageCardSkeleton } from "@/components/component-usage-card";
import { PrintCardSkeleton } from "@/components/print-card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      role="status"
      className="grid content-start gap-6 p-4 md:p-6 lg:grid-cols-2"
    >
      <span className="sr-only">Ładowanie…</span>
      <Skeleton className="aspect-4/3 rounded-xl" />
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-6 w-full" />
        </div>
        <Skeleton className="h-60 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
      </div>
      <div className="flex flex-col gap-4 lg:col-span-2">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-8 w-32" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <PrintCardSkeleton key={index} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-4 lg:col-span-2">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-8 w-40" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <ComponentUsageCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}
