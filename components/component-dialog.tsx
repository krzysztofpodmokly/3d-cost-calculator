"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { createComponent, updateComponent } from "@/app/components/actions";
import {
  ComponentForm,
  type ComponentValues,
} from "@/components/component-form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";

/** The add button with its dialog. */
export function AddComponentDialog({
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
      title="Nowy komponent"
      trigger={<Button id={id} />}
      focusAfterRemoval={focusAfterRemoval}
      content={<ComponentForm action={createComponent} />}
    >
      <PlusIcon data-icon="inline-start" />
      Dodaj komponent
    </FormDialog>
  );
}

/** The edit button with its dialog. */
export function EditComponentDialog({
  component,
}: {
  component: ComponentValues & { id: number };
}) {
  return (
    <FormDialog
      title="Edycja komponentu"
      trigger={
        <Button
          variant="outline"
          aria-label={`Edytuj komponent ${component.name}`}
        />
      }
      content={
        <ComponentForm
          action={(formData) => updateComponent(component.id, formData)}
          component={component}
        />
      }
    >
      <PencilIcon data-icon="inline-start" />
      Edytuj
    </FormDialog>
  );
}
