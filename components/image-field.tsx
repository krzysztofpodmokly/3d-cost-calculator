"use client";

import { useEffect, useId, useState, type ChangeEvent } from "react";
import Image from "next/image";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  imageFormats,
  imageTooLargeMessage,
  maxImageSize,
} from "@/lib/image-formats";

const acceptedImages = imageFormats.map(({ mimeType }) => mimeType).join(",");

/** The `image` file input of a form, with a preview of the image. */
export function ImageField({
  currentKey,
  errors,
}: {
  /** The saved image when editing; it is kept unless another is chosen. */
  currentKey?: string;
  /** Errors of the last save; pass a new array for each save. */
  errors?: string[];
}) {
  const id = useId();
  // Undefined until an image is chosen, null when the chosen one has no preview.
  const [chosenUrl, setChosenUrl] = useState<string | null>();
  // The errors that no longer apply, as another file was chosen.
  const [staleErrors, setStaleErrors] = useState<string[]>();
  const currentErrors = errors === staleErrors ? undefined : errors;
  const invalid = Boolean(currentErrors);

  useEffect(() => {
    if (!chosenUrl) return;
    return () => URL.revokeObjectURL(chosenUrl);
  }, [chosenUrl]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setChosenUrl(file && URL.createObjectURL(file));
    if (file) setStaleErrors(errors);
  }

  const currentUrl = currentKey && `/images/${currentKey}`;
  const previewUrl = chosenUrl === undefined ? currentUrl : chosenUrl;

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>Zdjęcie</FieldLabel>
      <Input
        id={id}
        name="image"
        type="file"
        accept={acceptedImages}
        required={!currentKey}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-hint ${id}-error` : `${id}-hint`}
        onChange={handleChange}
      />
      <FieldDescription id={`${id}-hint`}>
        JPG, PNG lub WebP, najwyżej 10 MB.
        {currentKey && " Bez nowego pliku zostanie obecne zdjęcie."}
      </FieldDescription>
      <FieldError id={`${id}-error`}>{currentErrors}</FieldError>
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
  );
}

/**
 * Calls a Server Action with a form that has an `ImageField`. The server cannot
 * answer a request over its body limit, so an image that is too large is left
 * out; the server reports it as missing, saves nothing, and still checks the
 * other fields.
 */
export async function submitWithImage<
  State extends { fieldErrors?: { image?: string[] } },
>(
  action: (formData: FormData) => Promise<State>,
  formData: FormData
): Promise<State> {
  const image = formData.get("image");
  const tooLarge = image instanceof File && image.size > maxImageSize;
  if (tooLarge) formData.delete("image");

  const result = await action(formData);
  if (!tooLarge) return result;
  return {
    ...result,
    fieldErrors: { ...result.fieldErrors, image: [imageTooLargeMessage] },
  };
}
