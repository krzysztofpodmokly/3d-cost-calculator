"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { createProduct, updateProduct } from "@/app/products/actions";
import { FormDialog } from "@/components/form-dialog";
import { ProductForm, type ProductValues } from "@/components/product-form";
import { Button } from "@/components/ui/button";

/** The add button with its dialog. */
export function AddProductDialog() {
  return (
    <FormDialog
      title="Nowy produkt"
      trigger={<Button />}
      content={<ProductForm action={createProduct} />}
    >
      <PlusIcon data-icon="inline-start" />
      Dodaj produkt
    </FormDialog>
  );
}

/** The edit button with its dialog. */
export function EditProductDialog({
  product,
}: {
  product: ProductValues & { id: number };
}) {
  return (
    <FormDialog
      title="Edycja produktu"
      trigger={<Button variant="outline" />}
      content={
        <ProductForm
          action={(formData) => updateProduct(product.id, formData)}
          product={product}
        />
      }
    >
      <PencilIcon data-icon="inline-start" />
      Edytuj
    </FormDialog>
  );
}
