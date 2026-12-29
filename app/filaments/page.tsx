import { Suspense } from "react";
import type { Metadata } from "next";
import { FilamentCard, FilamentCardSkeleton } from "@/components/filament-card";
import { AddFilamentDialog } from "@/components/filament-dialog";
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

const gridClassName = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

export default function FilamentsPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Filamenty</h1>
        <AddFilamentDialog id={addFilamentId} />
      </div>
      <Suspense fallback={<FilamentCatalogSkeleton />}>
        <FilamentCatalog />
      </Suspense>
    </div>
  );
}

async function FilamentCatalog() {
  const { active, archived } = await listCatalogFilaments();

  return (
    <>
      {active.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {archived.length > 0
                ? "Brak aktywnych filamentów"
                : "Brak filamentów"}
            </EmptyTitle>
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
      ) : (
        <ul className={gridClassName}>
          {active.map((filament) => (
            <li key={filament.id}>
              <FilamentCard
                filament={filament}
                heading="h2"
                focusAfterRemoval={addFilamentId}
              />
            </li>
          ))}
        </ul>
      )}
      {archived.length > 0 && (
        <section
          aria-labelledby="archived-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="archived-heading" className="text-lg font-semibold">
            Zarchiwizowane
          </h2>
          <ul className={gridClassName}>
            {archived.map((filament) => (
              <li key={filament.id}>
                <FilamentCard
                  filament={filament}
                  archived
                  heading="h3"
                  focusAfterRemoval={addFilamentId}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function FilamentCatalogSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Ładowanie…</span>
      <div className={gridClassName}>
        {Array.from({ length: 3 }, (_, index) => (
          <FilamentCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
