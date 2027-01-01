"use client";

import { deleteComponent } from "@/app/components/actions";
import { DeleteDialog } from "@/components/delete-dialog";
import { Button } from "@/components/ui/button";
import { deleteFailedMessage } from "@/lib/component-form";

/** The delete button with its confirmation. */
export function DeleteComponentDialog({
  component,
  focusAfterRemoval,
}: {
  component: { id: number; name: string };
  /** Id of the element to focus once the Component is gone from the page. */
  focusAfterRemoval: string;
}) {
  return (
    <DeleteDialog
      title={`Usunąć komponent „${component.name}”?`}
      description="Tej operacji nie można cofnąć."
      confirmLabel="Usuń komponent"
      failedMessage={deleteFailedMessage}
      action={() => deleteComponent(component.id)}
      trigger={
        <Button
          variant="destructive"
          aria-label={`Usuń komponent ${component.name}`}
        />
      }
      focusAfterRemoval={focusAfterRemoval}
    />
  );
}
