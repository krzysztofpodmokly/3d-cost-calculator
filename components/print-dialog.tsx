"use client";

import { PlusIcon } from "lucide-react";
import { createPrint } from "@/app/products/[slug]/actions";
import { FormDialog } from "@/components/form-dialog";
import { PrintForm } from "@/components/print-form";
import { Button } from "@/components/ui/button";
import type { SelectableFilament } from "@/lib/filaments";

/** The add button with its dialog. */
export function AddPrintDialog({
  productId,
  filaments,
  id,
  focusAfterRemoval,
}: {
  productId: number;
  /** The Filaments to choose from; without any, a message replaces the form. */
  filaments: SelectableFilament[];
  /** Id of the button. */
  id?: string;
  /** Id of the element to focus when saving removes this button from the page. */
  focusAfterRemoval?: string;
}) {
  return (
    <FormDialog
      title="Nowy wydruk"
      trigger={<Button id={id} />}
      focusAfterRemoval={focusAfterRemoval}
      content={
        filaments.length === 0 ? (
          <p className="text-muted-foreground">
            Brak filamentów do wyboru. Aby dodać wydruk, najpierw dodaj
            filament.
          </p>
        ) : (
          <PrintForm
            action={(formData) => createPrint(productId, formData)}
            filaments={filaments}
          />
        )
      }
    >
      <PlusIcon data-icon="inline-start" />
      Dodaj wydruk
    </FormDialog>
  );
}
