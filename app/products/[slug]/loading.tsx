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
        <Skeleton className="h-44 rounded-xl" />
      </div>
    </div>
  );
}
