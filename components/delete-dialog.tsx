"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactElement,
} from "react";
import { LoaderCircleIcon, Trash2Icon } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import {
  useDialogControl,
  type DialogControl,
} from "@/components/dialog-control";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { FieldError } from "@/components/ui/field";

/**
 * Asks for confirmation, then runs the deletion. It opens from its own delete
 * button, or from elsewhere when given a `control` instead.
 */
export function DeleteDialog({
  title,
  description,
  confirmLabel,
  failedMessage,
  action,
  trigger,
  control,
  focusAfterRemoval,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  /** Shown when the action could not be reached. */
  failedMessage: string;
  /** Deletes the record; an error keeps the dialog open. */
  action: () => Promise<{ error?: string }>;
  /** Id of the element to focus when the deletion removes the trigger from the page. */
  focusAfterRemoval?: string;
} & (
  | { trigger: ReactElement; control?: undefined }
  | { trigger?: undefined; control: DialogControl }
)) {
  const ownControl = useDialogControl();
  const { open, setOpen, finalFocus } = control ?? ownControl;
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const deleted = useRef(false);

  // Next.js keeps the page's state after leaving it, so close the dialog when
  // the page is hidden. Also runs when the deletion removes the trigger.
  useLayoutEffect(
    () => () => {
      setOpen(false);
      if (deleted.current && focusAfterRemoval) {
        document.getElementById(focusAfterRemoval)?.focus();
      }
    },
    [focusAfterRemoval, setOpen]
  );

  // Closing during the deletion would lose its error.
  function handleOpenChange(nextOpen: boolean) {
    if (pending) return;
    setError(undefined);
    setOpen(nextOpen);
  }

  function handleConfirm() {
    if (pending) return;
    // Removed while deleting, so a repeated failure is announced again.
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) {
          setError(result.error);
        } else {
          deleted.current = true;
          setOpen(false);
        }
      } catch (error) {
        // Lets the action's redirect through.
        unstable_rethrow(error);
        setError(failedMessage);
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      {trigger && (
        <AlertDialogTrigger render={trigger}>
          <Trash2Icon data-icon="inline-start" />
          Usuń
        </AlertDialogTrigger>
      )}
      <AlertDialogContent
        finalFocus={finalFocus}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="min-w-0 wrap-anywhere">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError>{error}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel>Anuluj</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirm}
            disabled={pending}
            // Keeps keyboard focus in place while deleting.
            focusableWhenDisabled
            className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
          >
            {pending && (
              <LoaderCircleIcon
                aria-hidden
                className="animate-spin motion-reduce:animate-none"
              />
            )}
            {pending ? "Usuwanie…" : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
