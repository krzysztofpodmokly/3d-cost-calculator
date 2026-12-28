"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { LoaderCircleIcon, Trash2Icon } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { deleteProduct } from "@/app/products/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { deleteFailedMessage } from "@/lib/product-form";

/** The delete button with its confirmation. */
export function DeleteProductDialog({
  product,
}: {
  product: { id: number; name: string };
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Next.js keeps the page's state after leaving it, so close the dialog when
  // the page is hidden.
  useLayoutEffect(() => () => setOpen(false), []);

  // Closing during the deletion would lose its error.
  function handleOpenChange(nextOpen: boolean) {
    if (pending) return;
    setError(undefined);
    setOpen(nextOpen);
  }

  function handleConfirm() {
    if (pending) return;
    // Removed while deleting, so a repeated failure is announced again.
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await deleteProduct(product.id);
        setError(result.error);
      } catch (error) {
        // Lets the action's redirect through.
        unstable_rethrow(error);
        setError(deleteFailedMessage);
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        <Trash2Icon data-icon="inline-start" />
        Usuń
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle className="min-w-0 wrap-anywhere">
            Usunąć produkt „{product.name}”?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Razem z nim zostaną usunięte jego wydruki, zdjęcia i plik projektu.
            Tej operacji nie można cofnąć.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError>{error}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel>Anuluj</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirm}
            disabled={pending}
            // Keeps keyboard focus in place while deleting.
            focusableWhenDisabled
            className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
          >
            {pending && (
              <LoaderCircleIcon
                aria-hidden
                className="animate-spin motion-reduce:animate-none"
              />
            )}
            {pending ? "Usuwanie…" : "Usuń produkt"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
