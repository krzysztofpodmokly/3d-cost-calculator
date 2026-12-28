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
import type { PrintDetails } from "@/lib/products";
import {
  parseQuantity,
  parseWeight,
  saveFailedMessage,
  toDateInput,
  toWeightInput,
  type PrintFormState,
} from "@/lib/print-form";

export type PrintValues = Omit<PrintDetails, "id" | "printedAt"> & {
  /** The value of a date input. */
  printedAt: string;
};

/** An option of the form, priced as saving it would cost the Print. */
type FilamentChoice = SelectableFilament & { archived?: boolean };

/** The fields, live cost, and save button of a Print; render it inside a dialog. */
export function PrintForm({
  action,
  filaments,
  print,
}: {
  action: (formData: FormData) => Promise<PrintFormState>;
  /** The Filaments to choose from, besides the one the Print already uses. */
  filaments: SelectableFilament[];
  /** Current values when editing; its image is kept unless another is chosen. */
  print?: PrintValues;
}) {
  const [filamentId, setFilamentId] = useState(
    print ? String(print.filament.id) : null
  );
  const [quantity, setQuantity] = useState(String(print?.quantity ?? 1));
  const [filamentUsed, setFilamentUsed] = useState(
    print ? toWeightInput(print.filamentUsed) : ""
  );
  const [today] = useState(() => toDateInput(new Date()));

  const choices = print ? withOwnFilament(filaments, print) : filaments;
  const filament = choices.find(({ id }) => String(id) === filamentId);

  return (
    <DialogForm action={action} failedMessage={saveFailedMessage}>
      {(errors) => (
        <>
          <FormField label="Nazwa" errors={errors.name}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="name"
                defaultValue={print?.name}
                required
                autoComplete="off"
              />
            )}
          </FormField>
          <ImageField currentKey={print?.imageKey} errors={errors.image} />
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
                  {choices.map((option) => (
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
            savedCost={print?.cost}
          />
          <DurationField
            defaultMinutes={print?.duration}
            errors={errors.duration}
          />
          <FormField label="Data druku" errors={errors.printedAt}>
            {(inputProps) => (
              <Input
                {...inputProps}
                name="printedAt"
                type="date"
                defaultValue={print?.printedAt ?? today}
                max={today}
                required
              />
            )}
          </FormField>
          <FormField label="Notatki (opcjonalnie)" errors={errors.notes}>
            {(inputProps) => (
              <Textarea
                {...inputProps}
                name="notes"
                defaultValue={print?.notes ?? undefined}
              />
            )}
          </FormField>
        </>
      )}
    </DialogForm>
  );
}

/**
 * Adds the Print's own Filament when it is archived. Its price is the Print's
 * Price Snapshot, which the server keeps unless another Filament is saved.
 */
function withOwnFilament(
  filaments: SelectableFilament[],
  { filament, price, priceBasis }: PrintValues
): FilamentChoice[] {
  const own = { ...filament, spoolPrice: price, spoolWeight: priceBasis };
  return filaments.some(({ id }) => id === own.id)
    ? filaments.map((other) => (other.id === own.id ? own : other))
    : [{ ...own, archived: true }, ...filaments];
}

function FilamentOption({ filament }: { filament: FilamentChoice }) {
  return (
    <span className="flex min-w-0 items-baseline gap-2 text-left whitespace-normal">
      <ColorSwatch color={filament.colorHex} />
      <span className="min-w-0 wrap-anywhere">
        {filament.manufacturer} {filament.name}, {filament.colorName}{" "}
        <span className="whitespace-nowrap text-muted-foreground">
          {formatPricePerKilogram(filament.spoolPrice, filament.spoolWeight)}
        </span>
        {filament.archived && (
          <span className="text-muted-foreground"> (zarchiwizowany)</span>
        )}
      </span>
    </span>
  );
}

/** Hours and minutes of one piece, which share their errors. */
function DurationField({
  defaultMinutes,
  errors,
}: {
  /** The saved duration when editing. */
  defaultMinutes?: number;
  errors?: string[];
}) {
  const id = useId();
  const invalid = Boolean(errors);
  const units = [
    {
      name: "hours",
      label: "godz.",
      accessibleLabel: "Godziny",
      defaultValue: defaultMinutes && Math.floor(defaultMinutes / 60),
    },
    {
      name: "minutes",
      label: "min",
      accessibleLabel: "Minuty",
      defaultValue: defaultMinutes && defaultMinutes % 60,
    },
  ];

  return (
    <Field data-invalid={invalid} aria-labelledby={`${id}-title`}>
      <FieldTitle id={`${id}-title`}>Czas druku na sztukę</FieldTitle>
      <div className="grid grid-cols-2 gap-4">
        {units.map(({ name, label, accessibleLabel, defaultValue }) => (
          <div key={name} className="flex items-center gap-2">
            <Input
              name={name}
              defaultValue={defaultValue}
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
  savedCost,
}: {
  filament?: SelectableFilament;
  /** Null while the entered value is invalid, like the weight. */
  quantity: number | null;
  filamentUsed: number | null;
  /** The current Print Cost when editing, shown once the new one differs. */
  savedCost?: number;
}) {
  const costOf = (pieces: number | null) =>
    filament && pieces && filamentUsed
      ? calculatePrintCost({
          filamentUsed,
          quantity: pieces,
          price: filament.spoolPrice,
          priceBasis: filament.spoolWeight,
        })
      : null;
  const show = (cost: number | null) =>
    cost === null ? "—" : formatPrice(cost);

  const cost = costOf(quantity);
  const changed = savedCost !== undefined && cost !== savedCost;

  return (
    <dl className="flex flex-col gap-2 rounded-lg border bg-muted/50 p-3">
      {changed && (
        <CostRow label="Obecny koszt" value={formatPrice(savedCost)} />
      )}
      <CostRow label={changed ? "Nowy koszt" : "Koszt"} value={show(cost)} />
      {quantity !== null && quantity > 1 && (
        <CostRow label="Koszt jednej sztuki" value={show(costOf(1))} />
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
