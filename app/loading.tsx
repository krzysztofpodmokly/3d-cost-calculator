import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <span className="sr-only">Ładowanie…</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="min-h-64 flex-1" />
    </div>
  );
}
