"use client";

import { archiveComponent, restoreComponent } from "@/app/components/actions";
import { ArchiveButton } from "@/components/archive-button";
import {
  archiveFailedMessage,
  restoreFailedMessage,
} from "@/lib/component-form";

/** Archives a Component or restores an Archived Component. */
export function ArchiveComponentButton({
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
      id={`archive-component-${id}`}
      itemName={`komponent ${name}`}
      archived={archived}
      action={() => (archived ? restoreComponent(id) : archiveComponent(id))}
      failedMessage={archived ? restoreFailedMessage : archiveFailedMessage}
    />
  );
}
