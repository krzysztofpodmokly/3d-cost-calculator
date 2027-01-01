"use client";

import { useState } from "react";
import { DialogForm, FormField } from "@/components/form-dialog";
import { ImageField } from "@/components/image-field";
import { ListSelect } from "@/components/list-select";
import { FieldDescription } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Component, ComponentCategory } from "@/db/schema";
import {
  saveFailedMessage,
  type ComponentFormState,
} from "@/lib/component-form";
import {
  componentSpecFields,
  type ComponentSpecField,
} from "@/lib/component-specs";
import { toDecimalInput } from "@/lib/decimal-input";
import { componentCategoryNames, componentUnitNames } from "@/lib/format";
import { toPriceInput } from "@/lib/pricing";

export type ComponentValues = Pick<
  Component,
  | "name"
  | "category"
  | "specs"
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
  const [category, setCategory] = useState<ComponentCategory | null>(
    component?.category ?? null
  );
  const discardsSpecs =
    component?.specs != null && category !== component.category;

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
          <div>
            <FormField label="Typ" errors={errors.category}>
              {(inputProps) => (
                <ListSelect
                  inputProps={inputProps}
                  name="category"
                  items={componentCategoryNames}
                  defaultValue={component?.category}
                  onValueChange={(value) =>
                    setCategory(value as ComponentCategory | null)
                  }
                  placeholder="Wybierz typ"
                />
              )}
            </FormField>
            {/* Always rendered, so that screen readers announce the warning. */}
            <div role="status" className="not-empty:pt-2">
              {discardsSpecs && (
                <FieldDescription>
                  Po zapisaniu znikną parametry poprzedniego typu (
                  {componentCategoryNames[component.category]}).
                </FieldDescription>
              )}
            </div>
          </div>
          {category &&
            componentSpecFields[category].map((field) => (
              <SpecField
                key={field.name}
                field={field}
                value={component?.specs?.[field.name]}
                errors={errors[field.name]}
              />
            ))}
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

/** One of the Component Specs, as its category defines it. */
function SpecField({
  field,
  value,
  errors,
}: {
  field: ComponentSpecField;
  /** Current value when editing. */
  value?: string | number;
  errors?: string[];
}) {
  const { name, label, unit, required = false } = field;
  const hint = [unit, !required && "opcjonalnie"].filter(Boolean).join(", ");

  return (
    <FormField label={hint ? `${label} (${hint})` : label} errors={errors}>
      {(inputProps) =>
        field.type === "choice" ? (
          <ListSelect
            inputProps={inputProps}
            name={name}
            items={field.options}
            defaultValue={value === undefined ? undefined : String(value)}
            placeholder={required ? "Wybierz z listy" : "Nie podano"}
            optional={!required}
          />
        ) : (
          <Input
            {...inputProps}
            name={name}
            defaultValue={
              typeof value === "number" ? toDecimalInput(value) : value
            }
            required={required}
            inputMode={field.type === "number" ? "decimal" : undefined}
            placeholder={field.type === "text" ? field.placeholder : undefined}
            autoComplete="off"
          />
        )
      }
    </FormField>
  );
}
