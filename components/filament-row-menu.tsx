"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisVerticalIcon,
  ExternalLinkIcon,
  LoaderCircleIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { archiveFilament, restoreFilament } from "@/app/filaments/actions";
import { DeleteFilamentDialog } from "@/components/delete-filament-dialog";
import { useDialogControl } from "@/components/dialog-control";
import { EditFilamentDialog } from "@/components/filament-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FieldError } from "@/components/ui/field";
import {
  archiveFailedMessage,
  restoreFailedMessage,
} from "@/lib/filament-form";
import type { CatalogFilament } from "@/lib/filaments";
import { formatFilamentName } from "@/lib/format";

/** The actions of a Filament; a failure to archive or restore shows below. */
export function FilamentRowMenu({
  filament,
  focusAfterArchiving,
  focusAfterRemoval,
}: {
  filament: CatalogFilament;
  /** Id of the element to focus when archiving hides the row. */
  focusAfterArchiving: string;
  /** Id of the element to focus once the Filament is deleted. */
  focusAfterRemoval: string;
}) {
  const { id, archived, url } = filament;
  const name = formatFilamentName(filament);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const editDialog = useDialogControl(triggerRef);
  const deleteDialog = useDialogControl(triggerRef);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const archivedNow = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);

  // The error widens the column, which may put it outside the scrolled table.
  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [error]);

  // Archiving removes the row while Archived Filaments are hidden. Focus then
  // moves on, unless it is already elsewhere.
  useLayoutEffect(
    () => () => {
      if (!archivedNow.current) return;
      // The element to focus may not be in the document yet.
      setTimeout(() => {
        if (document.activeElement === document.body) {
          document.getElementById(focusAfterArchiving)?.focus();
        }
      });
    },
    [focusAfterArchiving]
  );

  function handleArchive() {
    if (pending) return;
    // Removed while saving, so a repeated failure is announced again.
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await (archived
          ? restoreFilament(id)
          : archiveFilament(id));
        if (result.error) setError(result.error);
        else archivedNow.current = !archived;
      } catch {
        setError(archived ? restoreFailedMessage : archiveFailedMessage);
      }
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          render={<Button variant="ghost" size="icon" />}
          aria-label={`Akcje: filament ${name}`}
          aria-busy={pending}
        >
          {pending ? (
            <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" />
          ) : (
            <EllipsisVerticalIcon />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem onClick={() => editDialog.setOpen(true)}>
            <PencilIcon />
            Edytuj
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleArchive} disabled={pending}>
            {archived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
            {archived ? "Przywróć" : "Archiwizuj"}
          </DropdownMenuItem>
          {url && (
            <DropdownMenuLinkItem
              href={url}
              target="_blank"
              rel="noreferrer"
              closeOnClick
            >
              <ExternalLinkIcon />
              Strona sklepu
              <span className="sr-only">(otwiera się w nowej karcie)</span>
            </DropdownMenuLinkItem>
          )}
          {filament.printCount === 0 && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => deleteDialog.setOpen(true)}
            >
              <Trash2Icon />
              Usuń
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <EditFilamentDialog filament={filament} control={editDialog} />
      <DeleteFilamentDialog
        filament={{ id, name }}
        control={deleteDialog}
        focusAfterRemoval={focusAfterRemoval}
      />
      <FieldError
        ref={errorRef}
        className="ml-auto w-48 text-right whitespace-normal"
      >
        {error}
      </FieldError>
    </>
  );
}
