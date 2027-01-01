"use client";

import { useState } from "react";
import { DialogForm, FormField } from "@/components/form-dialog";
import { LiveValue, LiveValues } from "@/components/live-values";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ComponentUsage } from "@/db/schema";
import {
  parseUsageQuantity,
  saveFailedMessage,
  type ComponentUsageFormState,
} from "@/lib/component-usage-form";
import type { SelectableComponent } from "@/lib/components";
import { toDecimalInput } from "@/lib/decimal-input";
import { componentUnitNames, formatUnitPrice } from "@/lib/format";
import { calculateUsageCost, formatPrice } from "@/lib/pricing";
import type { ComponentUsageDetails } from "@/lib/products";

type FormAction = (formData: FormData) => Promise<ComponentUsageFormState>;

/** What a quantity is costed with. */
type UnitPrice = Pick<ComponentUsage, "unit" | "unitPrice">;

/** The fields for adding a Component to a Product; render it inside a dialog. */
export function AddComponentUsageForm({
  action,
  components,
}: {
  action: FormAction;
  /** The Components to choose from. */
  components: SelectableComponent[];
}) {
  const [componentId, setComponentId] = useState<string | null>(null);
  const component = components.find(({ id }) => String(id) === componentId);

  return (
    <DialogForm action={action} failedMessage={saveFailedMessage}>
      {(errors) => (
        <>
          <FormField label="Komponent" errors={errors.componentId}>
            {(inputProps) => (
              <Select
                name="componentId"
                value={componentId}
                onValueChange={setComponentId}
                required
              >
                <SelectTrigger
                  {...inputProps}
                  className="h-auto! min-h-8 w-full py-1 text-base whitespace-normal md:text-sm"
                >
                  <SelectValue placeholder="Wybierz komponent">
                    {component && <ComponentOption component={component} />}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {components.map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      <ComponentOption component={option} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          {component && (
            // The server refuses the save when the Catalog has changed since.
            <>
              <input type="hidden" name="unit" value={component.unit} />
              <input
                type="hidden"
                name="unitPrice"
                value={component.unitPrice}
              />
            </>
          )}
          <QuantityFields price={component} errors={errors.quantity} />
        </>
      )}
    </DialogForm>
  );
}

/** The quantity of a recorded Component Usage; render it inside a dialog. */
export function EditComponentUsageForm({
  action,
  usage,
}: {
  action: FormAction;
  usage: ComponentUsageDetails;
}) {
  return (
    <DialogForm action={action} failedMessage={saveFailedMessage}>
      {(errors) => (
        <>
          <p className="font-medium wrap-anywhere">{usage.component.name}</p>
          <QuantityFields
            price={usage}
            saved={usage}
            errors={errors.quantity}
          />
        </>
      )}
    </DialogForm>
  );
}

function ComponentOption({ component }: { component: SelectableComponent }) {
  return (
    <span className="min-w-0 text-left wrap-anywhere whitespace-normal">
      {component.name}{" "}
      <span className="whitespace-nowrap text-muted-foreground">
        {formatUnitPrice(component.unitPrice, component.unit)}
      </span>
    </span>
  );
}

/** The quantity with the cost it gives; the server calculates the saved one. */
function QuantityFields({
  price,
  saved,
  errors,
}: {
  /** Undefined until a Component is chosen. */
  price?: UnitPrice;
  /** The recorded values when editing; the cost is shown once the new one differs. */
  saved?: Pick<ComponentUsage, "quantity" | "cost">;
  errors?: string[];
}) {
  const [input, setInput] = useState(
    saved ? toDecimalInput(saved.quantity) : ""
  );

  const quantity = price ? parseUsageQuantity(input, price.unit) : null;
  const cost =
    price && quantity
      ? calculateUsageCost({ quantity, unitPrice: price.unitPrice })
      : null;
  const changed = saved !== undefined && cost !== saved.cost;

  return (
    <>
      <FormField
        label={price ? `Ilość (${componentUnitNames[price.unit]})` : "Ilość"}
        errors={errors}
      >
        {(inputProps) => (
          <Input
            {...inputProps}
            name="quantity"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            required
            inputMode={price?.unit === "pcs" ? "numeric" : "decimal"}
            autoComplete="off"
          />
        )}
      </FormField>
      <LiveValues>
        <LiveValue
          label={saved ? "Zapisana cena" : "Cena"}
          value={price ? formatUnitPrice(price.unitPrice, price.unit) : "—"}
        />
        {changed && (
          <LiveValue label="Obecny koszt" value={formatPrice(saved.cost)} />
        )}
        <LiveValue
          label={changed ? "Nowy koszt" : "Koszt"}
          value={cost === null ? "—" : formatPrice(cost)}
        />
      </LiveValues>
    </>
  );
}
