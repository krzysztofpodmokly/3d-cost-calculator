"use client";

import { deleteProduct } from "@/app/products/actions";
import { DeleteDialog } from "@/components/delete-dialog";
import { Button } from "@/components/ui/button";
import { deleteFailedMessage } from "@/lib/product-form";

/** The delete button with its confirmation. */
export function DeleteProductDialog({
  product,
}: {
  product: { id: number; name: string };
}) {
  return (
    <DeleteDialog
      title={`Usunąć produkt „${product.name}”?`}
      description="Razem z nim zostaną usunięte jego wydruki, zdjęcia, plik projektu i lista użytych komponentów. Same komponenty i ich zdjęcia pozostaną w katalogu. Tej operacji nie można cofnąć."
      confirmLabel="Usuń produkt"
      failedMessage={deleteFailedMessage}
      action={() => deleteProduct(product.id)}
      trigger={<Button variant="destructive" />}
    />
  );
}
