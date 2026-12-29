"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { createFilament, updateFilament } from "@/app/filaments/actions";
import { FilamentForm, type FilamentValues } from "@/components/filament-form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { formatFilamentName } from "@/lib/format";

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

/** The edit button with its dialog. */
export function EditFilamentDialog({
  filament,
}: {
  filament: FilamentValues & { id: number };
}) {
  return (
    <FormDialog
      title="Edycja filamentu"
      trigger={
        <Button
          variant="outline"
          aria-label={`Edytuj filament ${formatFilamentName(filament)}`}
        />
      }
      content={
        <FilamentForm
          action={(formData) => updateFilament(filament.id, formData)}
          filament={filament}
        />
      }
    >
      <PencilIcon data-icon="inline-start" />
      Edytuj
    </FormDialog>
  );
}
