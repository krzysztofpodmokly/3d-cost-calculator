"use client";

import { archiveFilament, restoreFilament } from "@/app/filaments/actions";
import { ArchiveButton } from "@/components/archive-button";
import {
  archiveFailedMessage,
  restoreFailedMessage,
} from "@/lib/filament-form";

/** Archives a Filament or restores an Archived Filament. */
export function ArchiveFilamentButton({
  id,
  name,
  archived,
}: {
  id: number;
  name: string;
  archived: boolean;
}) {
  return (
    <ArchiveButton
      id={`archive-filament-${id}`}
      itemName={`filament ${name}`}
      archived={archived}
      action={() => (archived ? restoreFilament(id) : archiveFilament(id))}
      failedMessage={archived ? restoreFailedMessage : archiveFailedMessage}
    />
  );
}
