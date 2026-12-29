"use client";

import { useId, useState } from "react";
import { ColorSwatch } from "@/components/color-swatch";
import { DialogForm, FormField } from "@/components/form-dialog";
import { ImageField } from "@/components/image-field";
import { LiveValue, LiveValues } from "@/components/live-values";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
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
  parseFilamentPrice,
  toPriceInput,
} from "@/lib/pricing";
import type { PrintDetails } from "@/lib/products";
import {
  parseQuantity,
  saveFailedMessage,
  toDateInput,
  type PrintFormState,
} from "@/lib/print-form";
import { parseWeight, toWeightInput } from "@/lib/weight";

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
  const [priceOverride, setPriceOverride] = useState(
    print?.priceOverridden ?? false
  );
  const [pricePerKg, setPricePerKg] = useState(
    print?.priceOverridden ? toPriceInput(print.price) : ""
  );
  const priceOverrideId = useId();
  const [today] = useState(() => toDateInput(new Date()));

  const choices = print ? withOwnFilament(filaments, print) : filaments;
  const filament = choices.find(({ id }) => String(id) === filamentId);
  const enteredPrice = parseFilamentPrice(pricePerKg);
  const catalogPrice = filament && {
    price: filament.spoolPrice,
    priceBasis: filament.spoolWeight,
  };
  const overridePrice =
    enteredPrice === null
      ? undefined
      : { price: enteredPrice, priceBasis: 1000 };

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
          <Field orientation="horizontal">
            <Checkbox
              id={priceOverrideId}
              name="priceOverride"
              checked={priceOverride}
              onCheckedChange={setPriceOverride}
            />
            <FieldLabel htmlFor={priceOverrideId}>
              Własna cena filamentu
            </FieldLabel>
          </Field>
          {priceOverride && (
            <FormField label="Cena za kg (zł)" errors={errors.pricePerKg}>
              {(inputProps) => (
                <Input
                  {...inputProps}
                  name="pricePerKg"
                  value={pricePerKg}
                  onChange={(event) => setPricePerKg(event.target.value)}
                  required
                  inputMode="decimal"
                  autoComplete="off"
                />
              )}
            </FormField>
          )}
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
            price={priceOverride ? overridePrice : catalogPrice}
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
 * Price Snapshot, which the server keeps unless another Filament is saved. After
 * a Price Override it is the Catalog Price, which removing the override takes.
 */
function withOwnFilament(
  filaments: SelectableFilament[],
  { filament, price, priceBasis, priceOverridden }: PrintValues
): FilamentChoice[] {
  const own = priceOverridden
    ? filament
    : { ...filament, spoolPrice: price, spoolWeight: priceBasis };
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
  price,
  quantity,
  filamentUsed,
  savedCost,
}: {
  /** Undefined until a Filament is chosen or a valid Price Override entered. */
  price?: Pick<PrintDetails, "price" | "priceBasis">;
  /** Null while the entered value is invalid, like the weight. */
  quantity: number | null;
  filamentUsed: number | null;
  /** The current Print Cost when editing, shown once the new one differs. */
  savedCost?: number;
}) {
  const costOf = (pieces: number | null) =>
    price && pieces && filamentUsed
      ? calculatePrintCost({ ...price, filamentUsed, quantity: pieces })
      : null;
  const show = (cost: number | null) =>
    cost === null ? "—" : formatPrice(cost);

  const cost = costOf(quantity);
  const changed = savedCost !== undefined && cost !== savedCost;

  return (
    <LiveValues>
      {changed && (
        <LiveValue label="Obecny koszt" value={formatPrice(savedCost)} />
      )}
      <LiveValue label={changed ? "Nowy koszt" : "Koszt"} value={show(cost)} />
      {quantity !== null && quantity > 1 && (
        <LiveValue label="Koszt jednej sztuki" value={show(costOf(1))} />
      )}
      <LiveValue
        label="Cena filamentu"
        value={
          price ? formatPricePerKilogram(price.price, price.priceBasis) : "—"
        }
      />
    </LiveValues>
  );
}
