import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = {
  title: "Nie znaleziono strony",
};

export default function NotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>
          <h1>Nie znaleziono strony</h1>
        </EmptyTitle>
        <EmptyDescription>
          Ta strona nie istnieje lub została usunięta.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href="/products" className={buttonVariants()}>
          Przejdź do produktów
        </Link>
      </EmptyContent>
    </Empty>
  );
}
