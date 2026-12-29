"use client";

import { deleteComponentUsage } from "@/app/products/[slug]/component-usage-actions";
import { DeleteDialog } from "@/components/delete-dialog";
import { Button } from "@/components/ui/button";
import { deleteFailedMessage } from "@/lib/component-usage-form";
import { formatQuantity } from "@/lib/format";
import type { ComponentUsageDetails } from "@/lib/products";

/** The delete button with its confirmation. */
export function DeleteComponentUsageDialog({
  usage,
  focusAfterRemoval,
}: {
  usage: ComponentUsageDetails;
  /** Id of the element to focus once the Component Usage is gone from the page. */
  focusAfterRemoval: string;
}) {
  const { name } = usage.component;
  const quantity = formatQuantity(usage.quantity, usage.unit);
  return (
    <DeleteDialog
      title={`Usunąć z produktu komponent „${name}” (${quantity})?`}
      description="Komponent pozostanie w katalogu. Tej operacji nie można cofnąć."
      confirmLabel="Usuń z produktu"
      failedMessage={deleteFailedMessage}
      action={() => deleteComponentUsage(usage.id)}
      trigger={
        <Button
          variant="destructive"
          aria-label={`Usuń z produktu: ${name}, ${quantity}`}
        />
      }
      focusAfterRemoval={focusAfterRemoval}
    />
  );
}
