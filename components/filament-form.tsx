"use client";

import { useState } from "react";
import { ColorSwatch } from "@/components/color-swatch";
import { DialogForm, FormField } from "@/components/form-dialog";
import { LiveValue, LiveValues } from "@/components/live-values";
import { FieldDescription } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Filament } from "@/db/schema";
import {
  parseColorHex,
  saveFailedMessage,
  type FilamentFormState,
} from "@/lib/filament-form";
import { materialNames } from "@/lib/format";
import {
  formatPricePerKilogram,
  parseFilamentPrice,
  toPriceInput,
} from "@/lib/pricing";
import { parseWeight, toWeightInput } from "@/lib/weight";

export type FilamentValues = Pick<
  Filament,
  | "manufacturer"
  | "name"
  | "material"
  | "colorName"
  | "colorHex"
  | "spoolWeight"
  | "spoolPrice"
  | "url"
>;

/** The fields, live price per kg, and save button of a Filament; render it inside a dialog. */
export function FilamentForm({
  action,
  filament,
}: {
  action: (formData: FormData) => Promise<FilamentFormState>;
  /** Current values when editing. */
  filament?: FilamentValues;
}) {
  const [colorHex, setColorHex] = useState(filament?.colorHex ?? "");
  const [spoolWeight, setSpoolWeight] = useState(
    toWeightInput(filament?.spoolWeight ?? 1000)
  );
  const [spoolPrice, setSpoolPrice] = useState(
    filament ? toPriceInput(filament.spoolPrice) : ""
  );

  const weight = parseWeight(spoolWeight);
  const price = parseFilamentPrice(spoolPrice);

  return (
    <DialogForm action={action} failedMessage={saveFailedMessage}>
      {(errors) => (
        <>
          <FormField label="Producent" errors={errors.manufacturer}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="manufacturer"
                defaultValue={filament?.manufacturer}
                required
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField label="Nazwa" errors={errors.name}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="name"
                defaultValue={filament?.name}
                required
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField label="Materiał" errors={errors.material}>
            {(inputProps) => (
              <Select
                name="material"
                items={materialNames}
                defaultValue={filament?.material ?? null}
                required
              >
                <SelectTrigger
                  {...inputProps}
                  className="w-full text-base md:text-sm"
                >
                  <SelectValue placeholder="Wybierz materiał" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {Object.entries(materialNames).map(([material, name]) => (
                    <SelectItem key={material} value={material}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label="Nazwa koloru" errors={errors.colorName}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="colorName"
                defaultValue={filament?.colorName}
                required
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField label="Kod koloru (opcjonalnie)" errors={errors.colorHex}>
            {(inputProps) => (
              <div className="flex items-center gap-3">
                <Input
                  {...inputProps}
                  name="colorHex"
                  value={colorHex}
                  onChange={(event) => setColorHex(event.target.value)}
                  placeholder="#ff0000"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <ColorSwatch
                  color={parseColorHex(colorHex)}
                  className="size-6"
                />
              </div>
            )}
          </FormField>
          <FormField label="Waga szpuli (g)" errors={errors.spoolWeight}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="spoolWeight"
                value={spoolWeight}
                onChange={(event) => setSpoolWeight(event.target.value)}
                required
                inputMode="decimal"
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField label="Cena szpuli (zł)" errors={errors.spoolPrice}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="spoolPrice"
                value={spoolPrice}
                onChange={(event) => setSpoolPrice(event.target.value)}
                required
                inputMode="decimal"
                autoComplete="off"
              />
            )}
          </FormField>
          <LiveValues>
            <LiveValue
              label="Cena za kg"
              value={
                price !== null && weight !== null
                  ? formatPricePerKilogram(price, weight)
                  : "—"
              }
            />
          </LiveValues>
          {filament && (
            <FieldDescription>
              Zmiana ceny nie wpływa na zapisane wydruki. Zachowują one swoją
              cenę i koszt.
            </FieldDescription>
          )}
          <FormField label="Link do sklepu (opcjonalnie)" errors={errors.url}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="url"
                type="url"
                defaultValue={filament?.url ?? undefined}
                placeholder="https://"
                autoComplete="off"
              />
            )}
          </FormField>
        </>
      )}
    </DialogForm>
  );
}
