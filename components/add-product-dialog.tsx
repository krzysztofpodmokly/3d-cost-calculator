"use client";

import { useLayoutEffect, useState } from "react";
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

  // Next.js keeps the page's state after opening the new Product, so close the
  // dialog when the page is hidden; otherwise it would be open on return.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    // A stray click outside must not discard the entered values.
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        Dodaj produkt
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nowy produkt</DialogTitle>
        </DialogHeader>
        <ProductForm action={createProduct} />
      </DialogContent>
    </Dialog>
  );
}
