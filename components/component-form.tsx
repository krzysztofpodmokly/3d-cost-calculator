"use client";

import { DialogForm, FormField } from "@/components/form-dialog";
import { ImageField } from "@/components/image-field";
import { ListSelect } from "@/components/list-select";
import { FieldDescription } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Component } from "@/db/schema";
import {
  saveFailedMessage,
  type ComponentFormState,
} from "@/lib/component-form";
import { componentCategoryNames, componentUnitNames } from "@/lib/format";
import { toPriceInput } from "@/lib/pricing";

export type ComponentValues = Pick<
  Component,
  | "name"
  | "category"
  | "unit"
  | "unitPrice"
  | "imageKey"
  | "supplier"
  | "url"
  | "notes"
>;

/** The fields and save button of a Component; render it inside a dialog. */
export function ComponentForm({
  action,
  component,
}: {
  action: (formData: FormData) => Promise<ComponentFormState>;
  /** Current values when editing. */
  component?: ComponentValues;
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
                defaultValue={component?.name}
                required
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField label="Kategoria" errors={errors.category}>
            {(inputProps) => (
              <ListSelect
                inputProps={inputProps}
                name="category"
                items={componentCategoryNames}
                defaultValue={component?.category}
                placeholder="Wybierz kategorię"
              />
            )}
          </FormField>
          <FormField label="Jednostka" errors={errors.unit}>
            {(inputProps) => (
              <ListSelect
                inputProps={inputProps}
                name="unit"
                items={componentUnitNames}
                defaultValue={component?.unit}
                placeholder="Wybierz jednostkę"
              />
            )}
          </FormField>
          <FormField label="Cena za jednostkę (zł)" errors={errors.unitPrice}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="unitPrice"
                defaultValue={
                  component ? toPriceInput(component.unitPrice) : undefined
                }
                required
                inputMode="decimal"
                autoComplete="off"
              />
            )}
          </FormField>
          {component && (
            <FieldDescription>
              Zmiana ceny lub jednostki nie wpływa na koszty już zapisane w
              produktach.
            </FieldDescription>
          )}
          <ImageField
            optional
            currentKey={component?.imageKey ?? undefined}
            errors={errors.image}
          />
          <FormField label="Dostawca (opcjonalnie)" errors={errors.supplier}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="supplier"
                defaultValue={component?.supplier ?? undefined}
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField label="Link do sklepu (opcjonalnie)" errors={errors.url}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="url"
                type="url"
                defaultValue={component?.url ?? undefined}
                placeholder="https://"
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField label="Notatki (opcjonalnie)" errors={errors.notes}>
            {(inputProps) => (
              <Textarea
                {...inputProps}
                name="notes"
                defaultValue={component?.notes ?? undefined}
              />
            )}
          </FormField>
        </>
      )}
    </DialogForm>
  );
}
