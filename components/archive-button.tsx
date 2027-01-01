"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

const archive = {
  label: "Archiwizuj",
  pendingLabel: "Archiwizowanie…",
  Icon: ArchiveIcon,
};
const restore = {
  label: "Przywróć",
  pendingLabel: "Przywracanie…",
  Icon: ArchiveRestoreIcon,
};

/** Archives a Catalog entry or restores an archived one; a failure shows below. */
export function ArchiveButton({
  id: buttonId,
  itemName,
  archived,
  action,
  failedMessage,
}: {
  /** Id of the button, the same whether or not the entry is archived. */
  id: string;
  /** Names the entry for assistive technology, e.g. "filament PLA". */
  itemName: string;
  archived: boolean;
  /** Archives or restores the entry. */
  action: () => Promise<{ error?: string }>;
  /** Shown when the action could not be reached. */
  failedMessage: string;
}) {
  const { label, pendingLabel, Icon } = archived ? restore : archive;
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const moved = useRef(false);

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
        const result = await action();
        if (result.error) setError(result.error);
        else moved.current = true;
      } catch {
        setError(failedMessage);
      }
    });
  }

  return (
    <>
      <Button
        id={buttonId}
        variant="outline"
        aria-label={pending ? pendingLabel : `${label} ${itemName}`}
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
