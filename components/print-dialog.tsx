"use client";

import Link from "next/link";
import { PencilIcon, PlusIcon } from "lucide-react";
import { createPrint, updatePrint } from "@/app/products/[slug]/actions";
import { FormDialog } from "@/components/form-dialog";
import { PrintForm, type PrintValues } from "@/components/print-form";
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
            Brak filamentów do wyboru. Aby dodać wydruk, najpierw dodaj filament
            w{" "}
            <Link
              href="/filaments"
              className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              katalogu filamentów
            </Link>
            .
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

/** The edit button with its dialog. */
export function EditPrintDialog({
  print,
  filaments,
}: {
  print: PrintValues & { id: number };
  /** The Filaments to choose from, besides the one the Print already uses. */
  filaments: SelectableFilament[];
}) {
  return (
    <FormDialog
      title="Edycja wydruku"
      trigger={
        <Button variant="outline" aria-label={`Edytuj wydruk ${print.name}`} />
      }
      content={
        <PrintForm
          action={(formData) => updatePrint(print.id, formData)}
          filaments={filaments}
          print={print}
        />
      }
    >
      <PencilIcon data-icon="inline-start" />
      Edytuj
    </FormDialog>
  );
}
