"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  type FormEvent,
} from "react";
import { LoaderCircleIcon } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { ImageField, submitWithImage } from "@/components/image-field";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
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
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, submit, pending] = useActionState(
    async (_previous: ProductFormState, formData: FormData) => {
      try {
        return await submitWithImage(action, formData);
      } catch (error) {
        // Lets the action's redirect through.
        unstable_rethrow(error);
        return { formError: saveFailedMessage };
      }
    },
    {}
  );
  const { fieldErrors, formError } = state;

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Unlike the `action` prop, this keeps the entered values after a failure.
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => submit(formData));
  }

  /** Connects an input with its label and error. */
  function inputProps(name: "name" | "description") {
    const invalid = Boolean(fieldErrors?.[name]);
    return {
      id: `${id}-${name}`,
      name,
      "aria-invalid": invalid,
      "aria-describedby": invalid ? `${id}-${name}-error` : undefined,
    };
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      // The server's messages are in Polish; the browser's may not be.
      noValidate
      className="flex min-w-0 flex-col gap-4"
    >
      <FieldGroup>
        <Field data-invalid={Boolean(fieldErrors?.name)}>
          <FieldLabel htmlFor={`${id}-name`}>Nazwa</FieldLabel>
          <Input
            {...inputProps("name")}
            defaultValue={product?.name}
            required
            autoComplete="off"
          />
          <FieldError id={`${id}-name-error`}>{fieldErrors?.name}</FieldError>
        </Field>
        <ImageField
          currentKey={product?.imageKey}
          errors={fieldErrors?.image}
        />
        <Field data-invalid={Boolean(fieldErrors?.description)}>
          <FieldLabel htmlFor={`${id}-description`}>
            Opis (opcjonalnie)
          </FieldLabel>
          <Textarea
            {...inputProps("description")}
            defaultValue={product?.description ?? undefined}
          />
          <FieldError id={`${id}-description-error`}>
            {fieldErrors?.description}
          </FieldError>
        </Field>
      </FieldGroup>
      {/* Removed while saving, so a repeated failure is announced again. */}
      {!pending && <FieldError>{formError}</FieldError>}
      <DialogFooter>
        <Button
          type="submit"
          disabled={pending}
          // Keeps keyboard focus in place while saving.
          focusableWhenDisabled
          className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
        >
          {pending && (
            <LoaderCircleIcon
              aria-hidden
              className="animate-spin motion-reduce:animate-none"
            />
          )}
          {pending ? "Zapisywanie…" : "Zapisz"}
        </Button>
      </DialogFooter>
    </form>
  );
}
