"use client";

import { deleteFilament } from "@/app/filaments/actions";
import { DeleteDialog } from "@/components/delete-dialog";
import { Button } from "@/components/ui/button";
import { deleteFailedMessage } from "@/lib/filament-form";

/** The delete button with its confirmation. */
export function DeleteFilamentDialog({
  filament,
  focusAfterRemoval,
}: {
  /** `name` tells it apart from similar Filaments, so it includes the color. */
  filament: { id: number; name: string };
  /** Id of the element to focus once the Filament is gone from the page. */
  focusAfterRemoval: string;
}) {
  return (
    <DeleteDialog
      title={`Usunąć filament „${filament.name}”?`}
      description="Tej operacji nie można cofnąć."
      confirmLabel="Usuń filament"
      failedMessage={deleteFailedMessage}
      action={() => deleteFilament(filament.id)}
      trigger={
        <Button
          variant="destructive"
          aria-label={`Usuń filament ${filament.name}`}
        />
      }
      focusAfterRemoval={focusAfterRemoval}
    />
  );
}
