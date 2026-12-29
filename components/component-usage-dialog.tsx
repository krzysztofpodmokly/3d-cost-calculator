"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import {
  createComponentUsage,
  updateComponentUsage,
} from "@/app/products/[slug]/component-usage-actions";
import {
  AddComponentUsageForm,
  EditComponentUsageForm,
} from "@/components/component-usage-form";
import { FormDialog } from "@/components/form-dialog";
import { TextLink } from "@/components/text-link";
import { Button } from "@/components/ui/button";
import type { SelectableComponent } from "@/lib/components";
import { formatQuantity } from "@/lib/format";
import type { ComponentUsageDetails } from "@/lib/products";

/** The add button with its dialog. */
export function AddComponentUsageDialog({
  productId,
  components,
  id,
  focusAfterRemoval,
}: {
  productId: number;
  /** The Components to choose from; without any, a message replaces the form. */
  components: SelectableComponent[];
  /** Id of the button. */
  id?: string;
  /** Id of the element to focus when saving removes this button from the page. */
  focusAfterRemoval?: string;
}) {
  return (
    <FormDialog
      title="Nowy komponent w produkcie"
      trigger={<Button id={id} />}
      focusAfterRemoval={focusAfterRemoval}
      content={
        components.length === 0 ? (
          <p className="text-muted-foreground">
            Brak komponentów do wyboru. Najpierw dodaj komponent w{" "}
            <TextLink href="/components">katalogu komponentów</TextLink>.
          </p>
        ) : (
          <AddComponentUsageForm
            action={(formData) => createComponentUsage(productId, formData)}
            components={components}
          />
        )
      }
    >
      <PlusIcon data-icon="inline-start" />
      Dodaj komponent
    </FormDialog>
  );
}

/** The edit button with its dialog. */
export function EditComponentUsageDialog({
  usage,
}: {
  usage: ComponentUsageDetails;
}) {
  return (
    <FormDialog
      title="Edycja ilości"
      trigger={
        <Button
          variant="outline"
          // The quantity tells apart records of the same Component.
          aria-label={`Edytuj ilość: ${usage.component.name}, ${formatQuantity(usage.quantity, usage.unit)}`}
        />
      }
      content={
        <EditComponentUsageForm
          action={(formData) => updateComponentUsage(usage.id, formData)}
          usage={usage}
        />
      }
    >
      <PencilIcon data-icon="inline-start" />
      Edytuj
    </FormDialog>
  );
}
