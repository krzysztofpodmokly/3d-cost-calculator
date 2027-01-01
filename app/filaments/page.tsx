import { Suspense } from "react";
import type { Metadata } from "next";
import { AddFilamentDialog } from "@/components/filament-dialog";
import {
  FilamentTable,
  FilamentTableSkeleton,
} from "@/components/filament-table";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { listCatalogFilaments } from "@/lib/filaments";

export const metadata: Metadata = {
  title: "Filamenty",
};

const addFilamentId = "add-filament";

export default function FilamentsPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Filamenty</h1>
        <AddFilamentDialog id={addFilamentId} />
      </div>
      <Suspense fallback={<FilamentListSkeleton />}>
        <FilamentList />
      </Suspense>
    </div>
  );
}

async function FilamentList() {
  const filaments = await listCatalogFilaments();

  if (filaments.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>Brak filamentów</EmptyTitle>
          <EmptyDescription>
            Tutaj pojawią się filamenty dostępne dla nowych wydruków wraz z
            cenami.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {/* The first Filament replaces the empty state. */}
          <AddFilamentDialog focusAfterRemoval={addFilamentId} />
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <FilamentTable filaments={filaments} focusAfterRemoval={addFilamentId} />
  );
}

function FilamentListSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Ładowanie…</span>
      <FilamentTableSkeleton />
    </div>
  );
}
