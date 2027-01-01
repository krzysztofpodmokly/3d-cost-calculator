import { Suspense } from "react";
import type { Metadata } from "next";
import {
  ComponentCard,
  ComponentCardSkeleton,
} from "@/components/component-card";
import { AddComponentDialog } from "@/components/component-dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { listCatalogComponents } from "@/lib/components";

export const metadata: Metadata = {
  title: "Komponenty",
};

const addComponentId = "add-component";

const gridClassName = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

export default function ComponentsPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Komponenty</h1>
        <AddComponentDialog id={addComponentId} />
      </div>
      <Suspense fallback={<ComponentCatalogSkeleton />}>
        <ComponentCatalog />
      </Suspense>
    </div>
  );
}

async function ComponentCatalog() {
  const { active, archived } = await listCatalogComponents();

  return (
    <>
      {active.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {archived.length > 0
                ? "Brak aktywnych komponentów"
                : "Brak komponentów"}
            </EmptyTitle>
            <EmptyDescription>
              Tutaj pojawią się taśmy LED, zasilacze, sterowniki i inne
              komponenty wraz z cenami.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {/* The first Component replaces the empty state. */}
            <AddComponentDialog focusAfterRemoval={addComponentId} />
          </EmptyContent>
        </Empty>
      ) : (
        <ul className={gridClassName}>
          {active.map((component) => (
            <li key={component.id}>
              <ComponentCard
                component={component}
                heading="h2"
                focusAfterRemoval={addComponentId}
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
            {archived.map((component) => (
              <li key={component.id}>
                <ComponentCard
                  component={component}
                  archived
                  heading="h3"
                  focusAfterRemoval={addComponentId}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function ComponentCatalogSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Ładowanie…</span>
      <div className={gridClassName}>
        {Array.from({ length: 3 }, (_, index) => (
          <ComponentCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
