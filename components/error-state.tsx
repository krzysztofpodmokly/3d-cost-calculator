import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export function ErrorState({ retry }: { retry: () => void }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>
          <h1>Coś poszło nie tak</h1>
        </EmptyTitle>
        <EmptyDescription>
          Nie udało się wyświetlić tej strony.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={() => retry()}>Spróbuj ponownie</Button>
      </EmptyContent>
    </Empty>
  );
}
