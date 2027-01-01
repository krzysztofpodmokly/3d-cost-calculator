"use client";

import { deleteFilament } from "@/app/filaments/actions";
import { DeleteDialog } from "@/components/delete-dialog";
import type { DialogControl } from "@/components/dialog-control";
import { deleteFailedMessage } from "@/lib/filament-form";

/** The delete confirmation, opened from the row menu of the Filament. */
export function DeleteFilamentDialog({
  filament,
  control,
  focusAfterRemoval,
}: {
  /** `name` tells it apart from similar Filaments, so it includes the color. */
  filament: { id: number; name: string };
  control: DialogControl;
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
      control={control}
      focusAfterRemoval={focusAfterRemoval}
    />
  );
}
