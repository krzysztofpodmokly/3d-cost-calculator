"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { archiveFilament, restoreFilament } from "@/app/filaments/actions";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import {
  archiveFailedMessage,
  restoreFailedMessage,
} from "@/lib/filament-form";

/** Archives a Filament or restores an Archived Filament; a failure shows below. */
export function ArchiveFilamentButton({
  id,
  name,
  archived,
}: {
  id: number;
  name: string;
  archived: boolean;
}) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const moved = useRef(false);
  const buttonId = `archive-filament-${id}`;

  // The card moves to the other section, which replaces this button with the
  // opposite one. Focus follows it there, unless it is already elsewhere.
  useLayoutEffect(
    () => () => {
      if (!moved.current) return;
      // The new button may not be in the document yet.
      setTimeout(() => {
        if (document.activeElement === document.body) {
          document.getElementById(buttonId)?.focus();
        }
      });
    },
    [buttonId]
  );

  function handleClick() {
    if (pending) return;
    // Removed while saving, so a repeated failure is announced again.
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await (archived ? restoreFilament : archiveFilament)(id);
        if (result.error) setError(result.error);
        else moved.current = true;
      } catch {
        setError(archived ? restoreFailedMessage : archiveFailedMessage);
      }
    });
  }

  const Icon = archived ? ArchiveRestoreIcon : ArchiveIcon;
  const label = archived ? "Przywróć" : "Archiwizuj";
  const pendingLabel = archived ? "Przywracanie…" : "Archiwizowanie…";

  return (
    <>
      <Button
        id={buttonId}
        variant="outline"
        aria-label={pending ? pendingLabel : `${label} filament ${name}`}
        onClick={handleClick}
        disabled={pending}
        // Keeps keyboard focus in place while saving.
        focusableWhenDisabled
        className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
      >
        {pending ? (
          <LoaderCircleIcon
            data-icon="inline-start"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Icon data-icon="inline-start" />
        )}
        {pending ? pendingLabel : label}
      </Button>
      <FieldError className="order-last basis-full">{error}</FieldError>
    </>
  );
}
