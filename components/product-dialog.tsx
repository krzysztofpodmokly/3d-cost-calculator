"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { PencilIcon, PlusIcon } from "lucide-react";
import { createProduct, updateProduct } from "@/app/products/actions";
import { ProductForm, type ProductValues } from "@/components/product-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ProductFormState } from "@/lib/product-form";

/** The add button with its dialog. */
export function AddProductDialog() {
  return (
    <ProductDialog
      title="Nowy produkt"
      action={createProduct}
      trigger={<Button />}
    >
      <PlusIcon data-icon="inline-start" />
      Dodaj produkt
    </ProductDialog>
  );
}

/** The edit button with its dialog. */
export function EditProductDialog({
  product,
}: {
  product: ProductValues & { id: number };
}) {
  return (
    <ProductDialog
      title="Edycja produktu"
      action={(formData) => updateProduct(product.id, formData)}
      product={product}
      trigger={<Button variant="outline" />}
    >
      <PencilIcon data-icon="inline-start" />
      Edytuj
    </ProductDialog>
  );
}

function ProductDialog({
  title,
  action,
  product,
  trigger,
  children,
}: {
  title: string;
  action: (formData: FormData) => Promise<ProductFormState>;
  product?: ProductValues;
  trigger: ReactElement;
  /** Content of the trigger button. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const saving = useRef(false);

  // Next.js keeps the page's state after opening another address, so close the
  // dialog when the page is hidden; otherwise it would be open on return.
  useLayoutEffect(() => () => setOpen(false), []);

  async function save(formData: FormData) {
    saving.current = true;
    try {
      const result = await action(formData);
      if (result.saved) setOpen(false);
      return result;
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
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <ProductForm action={save} product={product} />
      </DialogContent>
    </Dialog>
  );
}
