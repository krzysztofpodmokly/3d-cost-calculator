"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { LoaderCircleIcon } from "lucide-react";
import Image from "next/image";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { imageFormats, maxImageSize } from "@/lib/image-formats";
import {
  imageTooLargeMessage,
  saveFailedMessage,
  type ProductFormState,
} from "@/lib/product-form";

const acceptedImages = imageFormats.map(({ mimeType }) => mimeType).join(",");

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
  // Undefined until an image is chosen, null when the chosen one has no preview.
  const [chosenUrl, setChosenUrl] = useState<string | null>();
  const [state, submit, pending] = useActionState(
    async (_previous: ProductFormState, formData: FormData) => {
      // The server cannot answer a request over its body limit, so leave out an
      // image that is too large; the server reports it as missing, saves nothing,
      // and still checks the other fields.
      const image = formData.get("image");
      const tooLarge = image instanceof File && image.size > maxImageSize;
      if (tooLarge) formData.delete("image");
      try {
        const result = await action(formData);
        if (!tooLarge) return result;
        return {
          fieldErrors: { ...result.fieldErrors, image: [imageTooLargeMessage] },
        };
      } catch (error) {
        // Lets the action's redirect through.
        unstable_rethrow(error);
        return { formError: saveFailedMessage };
      }
    },
    {}
  );
  // The result whose image error no longer applies, as another file was chosen.
  const [staleImageState, setStaleImageState] = useState<ProductFormState>();
  const { formError } = state;
  const fieldErrors =
    state === staleImageState
      ? { ...state.fieldErrors, image: undefined }
      : state.fieldErrors;

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  useEffect(() => {
    if (!chosenUrl) return;
    return () => URL.revokeObjectURL(chosenUrl);
  }, [chosenUrl]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Unlike the `action` prop, this keeps the entered values after a failure.
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => submit(formData));
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setChosenUrl(file && URL.createObjectURL(file));
    if (file) setStaleImageState(state);
  }

  /** Connects an input with its label and messages. */
  function inputProps(name: "name" | "description" | "image", hint = false) {
    const invalid = Boolean(fieldErrors?.[name]);
    const describedBy = [
      hint && `${id}-${name}-hint`,
      invalid && `${id}-${name}-error`,
    ].filter(Boolean);
    return {
      id: `${id}-${name}`,
      name,
      "aria-invalid": invalid,
      "aria-describedby": describedBy.join(" ") || undefined,
    };
  }

  const currentUrl = product && `/images/${product.imageKey}`;
  const previewUrl = chosenUrl === undefined ? currentUrl : chosenUrl;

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
        <Field data-invalid={Boolean(fieldErrors?.image)}>
          <FieldLabel htmlFor={`${id}-image`}>Zdjęcie</FieldLabel>
          <Input
            {...inputProps("image", true)}
            type="file"
            accept={acceptedImages}
            required={!product}
            onChange={handleImageChange}
          />
          <FieldDescription id={`${id}-image-hint`}>
            JPG, PNG lub WebP, najwyżej 10 MB.
            {product && " Bez nowego pliku zostanie obecne zdjęcie."}
          </FieldDescription>
          <FieldError id={`${id}-image-error`}>{fieldErrors?.image}</FieldError>
          {previewUrl && (
            <div className="relative h-48 overflow-hidden rounded-lg border bg-muted">
              <Image
                src={previewUrl}
                alt={chosenUrl ? "Podgląd wybranego zdjęcia" : "Obecne zdjęcie"}
                fill
                unoptimized
                className="object-contain"
                onError={() => setChosenUrl(null)}
              />
            </div>
          )}
        </Field>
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
