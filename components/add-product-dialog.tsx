"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { PlusIcon } from "lucide-react";
import { createProduct } from "@/app/products/actions";
import { ProductForm } from "@/components/product-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** The add button with its dialog. */
export function AddProductDialog() {
  const [open, setOpen] = useState(false);
  const saving = useRef(false);

  // Next.js keeps the page's state after opening the new Product, so close the
  // dialog when the page is hidden; otherwise it would be open on return.
  useLayoutEffect(() => () => setOpen(false), []);

  async function save(formData: FormData) {
    saving.current = true;
    try {
      return await createProduct(formData);
    } finally {
      saving.current = false;
    }
  }

  // Closing during a save would lose its error and allow a second submit.
  function handleOpenChange(nextOpen: boolean) {
    if (!saving.current) setOpen(nextOpen);
  }

  return (
    // A stray click outside must not discard the entered values.
    <Dialog open={open} onOpenChange={handleOpenChange} disablePointerDismissal>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        Dodaj produkt
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nowy produkt</DialogTitle>
        </DialogHeader>
        <ProductForm action={save} />
      </DialogContent>
    </Dialog>
  );
}
