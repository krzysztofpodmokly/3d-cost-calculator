import type { Metadata } from "next";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = {
  title: "Produkty",
};

export default function ProductsPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Produkty</h1>
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>Brak produktów</EmptyTitle>
          <EmptyDescription>
            Tutaj pojawią się Twoje produkty wraz z kosztami produkcji.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}
