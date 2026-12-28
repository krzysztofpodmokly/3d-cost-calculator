"use client";

import { useId, useState } from "react";
import { ColorSwatch } from "@/components/color-swatch";
import { DialogForm, FormField } from "@/components/form-dialog";
import { ImageField } from "@/components/image-field";
import { Field, FieldError, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { SelectableFilament } from "@/lib/filaments";
import {
  calculatePrintCost,
  formatPrice,
  formatPricePerKilogram,
} from "@/lib/pricing";
import {
  parseQuantity,
  parseWeight,
  saveFailedMessage,
  toDateInput,
  type PrintFormState,
} from "@/lib/print-form";

/** The fields, live cost, and save button of a Print; render it inside a dialog. */
export function PrintForm({
  action,
  filaments,
}: {
  action: (formData: FormData) => Promise<PrintFormState>;
  /** The Filaments to choose from. */
  filaments: SelectableFilament[];
}) {
  const [filamentId, setFilamentId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [filamentUsed, setFilamentUsed] = useState("");
  const [today] = useState(() => toDateInput(new Date()));

  const filament = filaments.find(({ id }) => String(id) === filamentId);

  return (
    <DialogForm action={action} failedMessage={saveFailedMessage}>
      {(errors) => (
        <>
          <FormField label="Nazwa" errors={errors.name}>
            {(inputProps) => (
              <Input {...inputProps} name="name" required autoComplete="off" />
            )}
          </FormField>
          <ImageField errors={errors.image} />
          <FormField label="Filament" errors={errors.filamentId}>
            {(inputProps) => (
              <Select
                name="filamentId"
                value={filamentId}
                onValueChange={setFilamentId}
                required
              >
                <SelectTrigger
                  {...inputProps}
                  className="h-auto! min-h-8 w-full py-1 text-base whitespace-normal md:text-sm"
                >
                  <SelectValue placeholder="Wybierz filament">
                    {filament && <FilamentOption filament={filament} />}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {filaments.map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      <FilamentOption filament={option} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label="Ilość (szt.)" errors={errors.quantity}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="quantity"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                required
                inputMode="numeric"
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField
            label="Zużyty filament na sztukę (g)"
            errors={errors.filamentUsed}
          >
            {(inputProps) => (
              <Input
                {...inputProps}
                name="filamentUsed"
                value={filamentUsed}
                onChange={(event) => setFilamentUsed(event.target.value)}
                required
                inputMode="decimal"
                autoComplete="off"
              />
            )}
          </FormField>
          <LiveCost
            filament={filament}
            quantity={parseQuantity(quantity)}
            filamentUsed={parseWeight(filamentUsed)}
          />
          <DurationField errors={errors.duration} />
          <FormField label="Data druku" errors={errors.printedAt}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="printedAt"
                type="date"
                defaultValue={today}
                max={today}
                required
              />
            )}
          </FormField>
          <FormField label="Notatki (opcjonalnie)" errors={errors.notes}>
            {(inputProps) => <Textarea {...inputProps} name="notes" />}
          </FormField>
        </>
      )}
    </DialogForm>
  );
}

function FilamentOption({ filament }: { filament: SelectableFilament }) {
  return (
    <span className="flex min-w-0 items-baseline gap-2 text-left whitespace-normal">
      <ColorSwatch color={filament.colorHex} />
      <span className="min-w-0 wrap-anywhere">
        {filament.manufacturer} {filament.name}, {filament.colorName}{" "}
        <span className="whitespace-nowrap text-muted-foreground">
          {formatPricePerKilogram(filament.spoolPrice, filament.spoolWeight)}
        </span>
      </span>
    </span>
  );
}

/** Hours and minutes of one piece, which share their errors. */
function DurationField({ errors }: { errors?: string[] }) {
  const id = useId();
  const invalid = Boolean(errors);
  const units = [
    { name: "hours", label: "godz.", accessibleLabel: "Godziny" },
    { name: "minutes", label: "min", accessibleLabel: "Minuty" },
  ];

  return (
    <Field data-invalid={invalid} aria-labelledby={`${id}-title`}>
      <FieldTitle id={`${id}-title`}>Czas druku na sztukę</FieldTitle>
      <div className="grid grid-cols-2 gap-4">
        {units.map(({ name, label, accessibleLabel }) => (
          <div key={name} className="flex items-center gap-2">
            <Input
              name={name}
              aria-label={accessibleLabel}
              aria-invalid={invalid}
              aria-describedby={invalid ? `${id}-error` : undefined}
              inputMode="numeric"
              autoComplete="off"
            />
            <span aria-hidden className="text-muted-foreground">
              {label}
            </span>
          </div>
        ))}
      </div>
      <FieldError id={`${id}-error`}>{errors}</FieldError>
    </Field>
  );
}

/** The cost the entered values give; the server calculates the saved one. */
function LiveCost({
  filament,
  quantity,
  filamentUsed,
}: {
  filament?: SelectableFilament;
  /** Null while the entered value is invalid, like the weight. */
  quantity: number | null;
  filamentUsed: number | null;
}) {
  const costOf = (pieces: number | null) =>
    filament && pieces && filamentUsed
      ? formatPrice(
          calculatePrintCost({
            filamentUsed,
            quantity: pieces,
            price: filament.spoolPrice,
            priceBasis: filament.spoolWeight,
          })
        )
      : "—";

  return (
    <dl className="flex flex-col gap-2 rounded-lg border bg-muted/50 p-3">
      <CostRow label="Koszt" value={costOf(quantity)} />
      {quantity !== null && quantity > 1 && (
        <CostRow label="Koszt jednej sztuki" value={costOf(1)} />
      )}
      <CostRow
        label="Cena filamentu"
        value={
          filament
            ? formatPricePerKilogram(filament.spoolPrice, filament.spoolWeight)
            : "—"
        }
      />
    </dl>
  );
}

function CostRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium wrap-anywhere tabular-nums">
        {value}
      </dd>
    </div>
  );
}
