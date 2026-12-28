"use client";

import { DialogForm, FormField } from "@/components/form-dialog";
import { ImageField } from "@/components/image-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveFailedMessage, type ProductFormState } from "@/lib/product-form";

export type ProductValues = {
  name: string;
  description: string | null;
  imageKey: string;
};

/** The fields and save button of a Product; render it inside a dialog. */
export function ProductForm({
  action,
  product,
}: {
  action: (formData: FormData) => Promise<ProductFormState>;
  /** Current values when editing; its image is kept unless another is chosen. */
  product?: ProductValues;
}) {
  return (
    <DialogForm action={action} failedMessage={saveFailedMessage}>
      {(errors) => (
        <>
          <FormField label="Nazwa" errors={errors.name}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="name"
                defaultValue={product?.name}
                required
                autoComplete="off"
              />
            )}
          </FormField>
          <ImageField currentKey={product?.imageKey} errors={errors.image} />
          <FormField label="Opis (opcjonalnie)" errors={errors.description}>
            {(inputProps) => (
              <Textarea
                {...inputProps}
                name="description"
                defaultValue={product?.description ?? undefined}
              />
            )}
          </FormField>
        </>
      )}
    </DialogForm>
  );
}
