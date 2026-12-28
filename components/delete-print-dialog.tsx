"use client";

import { deletePrint } from "@/app/products/[slug]/actions";
import { DeleteDialog } from "@/components/delete-dialog";
import { Button } from "@/components/ui/button";
import { deleteFailedMessage } from "@/lib/print-form";

/** The delete button with its confirmation. */
export function DeletePrintDialog({
  print,
  focusAfterRemoval,
}: {
  print: { id: number; name: string };
  /** Id of the element to focus once the Print is gone from the page. */
  focusAfterRemoval: string;
}) {
  return (
    <DeleteDialog
      title={`Usunąć wydruk „${print.name}”?`}
      description="Razem z nim zostanie usunięte jego zdjęcie. Tej operacji nie można cofnąć."
      confirmLabel="Usuń wydruk"
      failedMessage={deleteFailedMessage}
      action={() => deletePrint(print.id)}
      trigger={
        <Button
          variant="destructive"
          aria-label={`Usuń wydruk ${print.name}`}
        />
      }
      focusAfterRemoval={focusAfterRemoval}
    />
  );
}
