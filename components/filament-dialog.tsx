"use client";

import { PlusIcon } from "lucide-react";
import { createFilament, updateFilament } from "@/app/filaments/actions";
import type { DialogControl } from "@/components/dialog-control";
import { FilamentForm, type FilamentValues } from "@/components/filament-form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";

/** The add button with its dialog. */
export function AddFilamentDialog({
  id,
  focusAfterRemoval,
}: {
  /** Id of the button. */
  id?: string;
  /** Id of the element to focus when saving removes this button from the page. */
  focusAfterRemoval?: string;
}) {
  return (
    <FormDialog
      title="Nowy filament"
      trigger={<Button id={id} />}
      focusAfterRemoval={focusAfterRemoval}
      content={<FilamentForm action={createFilament} />}
    >
      <PlusIcon data-icon="inline-start" />
      Dodaj filament
    </FormDialog>
  );
}

/** The edit dialog, opened from the row menu of the Filament. */
export function EditFilamentDialog({
  filament,
  control,
}: {
  filament: FilamentValues & { id: number };
  control: DialogControl;
}) {
  return (
    <FormDialog
      title="Edycja filamentu"
      control={control}
      content={
        <FilamentForm
          action={(formData) => updateFilament(filament.id, formData)}
          filament={filament}
        />
      }
    />
  );
}
