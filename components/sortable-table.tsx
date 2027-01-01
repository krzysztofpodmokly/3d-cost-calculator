"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { cn } from "cn";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { sortRows, type SortDirection, type SortValue } from "@/lib/sort";

export type SortableColumn<Row> = {
  /** Unique within the table. */
  id: string;
  header: string;
  /** What to sort by: the value itself, not its formatted text. */
  sortValue: (row: Row) => SortValue;
  cell: (row: Row) => ReactNode;
  /** Aligns the column to the right, for numbers. */
  numeric?: boolean;
};

const sortIcons = {
  ascending: ArrowUpIcon,
  descending: ArrowDownIcon,
};

type Sort = { columnId: string; direction: SortDirection };

/**
 * A table sorted in the browser by clicking its headers. Until then it has the
 * initial sort, or else the rows keep the order they are given in. The first column names the row and stays in
 * place when a narrow screen scrolls the table sideways.
 */
export function SortableTable<Row extends { id: number }>({
  caption,
  columns,
  rows,
  initialSort,
  rowHref,
  rowActions,
  isDimmed,
}: {
  /** Names the table for screen readers. */
  caption: string;
  columns: SortableColumn<Row>[];
  rows: Row[];
  initialSort?: Sort;
  /**
   * The page a click anywhere in the row opens. The first column must link to
   * it too, for the keyboard and screen readers.
   */
  rowHref?: (row: Row) => string;
  /** The menu at the end of each row. */
  rowActions?: (row: Row) => ReactNode;
  /** Whether to show the row in a weaker color, such as an archived one. */
  isDimmed?: (row: Row) => boolean;
}) {
  const [sort, setSort] = useState(initialSort);
  const openRow = useOpenRow();

  const sortedColumn = columns.find(({ id }) => id === sort?.columnId);
  const sortedRows =
    sort && sortedColumn
      ? sortRows(rows, sortedColumn.sortValue, sort.direction)
      : rows;

  function sortBy(columnId: string) {
    setSort((current) => ({
      columnId,
      direction:
        current?.columnId === columnId && current.direction === "ascending"
          ? "descending"
          : "ascending",
    }));
  }

  return (
    // The scroll padding keeps a focused header clear of the sticky columns.
    <div
      className={cn(
        "overflow-hidden rounded-xl border *:data-[slot=table-container]:scroll-pl-48",
        rowActions && "sm:*:data-[slot=table-container]:scroll-pr-16"
      )}
    >
      <Table>
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map(({ id, header, numeric }, index) => {
              const direction = sort?.columnId === id ? sort.direction : null;
              const Icon = direction
                ? sortIcons[direction]
                : ChevronsUpDownIcon;
              return (
                <TableHead
                  key={id}
                  scope="col"
                  aria-sort={direction ?? undefined}
                  className={cn(
                    numeric && "text-right",
                    index === 0 && stickyClassName
                  )}
                >
                  <button
                    type="button"
                    onClick={() => sortBy(id)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-md px-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                      !direction && "text-muted-foreground"
                    )}
                  >
                    {header}
                    <Icon
                      aria-hidden
                      className={cn("size-4", !direction && "opacity-50")}
                    />
                  </button>
                </TableHead>
              );
            })}
            {rowActions && (
              <TableHead scope="col" className={stickyActionsClassName}>
                <span className="sr-only">Akcje</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedRows.map((row) => (
            <TableRow
              key={row.id}
              className={cn(
                "group/row hover:bg-muted has-aria-expanded:bg-muted",
                isDimmed?.(row) && "text-muted-foreground",
                rowHref && "cursor-pointer"
              )}
              {...(rowHref && openRow(rowHref(row)))}
            >
              {columns.map(({ id, cell, numeric }, index) => (
                <TableCell
                  key={id}
                  className={cn(
                    "px-4",
                    numeric && "text-right tabular-nums",
                    index === 0 &&
                      cn(
                        stickyClassName,
                        stickyRowClassName,
                        "whitespace-normal"
                      )
                  )}
                >
                  {cell(row)}
                </TableCell>
              ))}
              {rowActions && (
                <TableCell
                  className={cn(
                    "px-4 text-right",
                    stickyActionsClassName,
                    stickyRowClassName
                  )}
                >
                  {rowActions(row)}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// Opaque, because the other columns scroll underneath.
const stickyClassName = "sticky left-0 z-10 bg-background";
// On a phone the two sticky columns would leave too little room between them.
const stickyActionsClassName = "bg-background sm:sticky sm:right-0 sm:z-10";
// Follows the background of the row, which the opaque cell covers.
const stickyRowClassName =
  "transition-colors group-hover/row:bg-muted group-has-aria-expanded/row:bg-muted";

/**
 * Returns the handlers that make a whole row act as a link. A link stretched
 * over the row would end at the sticky cell it is in.
 */
function useOpenRow() {
  const router = useRouter();

  return (href: string) => ({
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (isInteractive(event.target)) return;
      // The click that ends a text selection is not meant to leave the page.
      if (window.getSelection()?.type === "Range") return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) openNewTab(href);
      else router.push(href);
    },
    onAuxClick: (event: MouseEvent<HTMLElement>) => {
      if (event.button === 1 && !isInteractive(event.target)) openNewTab(href);
    },
  });
}

function isInteractive(target: EventTarget) {
  return target instanceof Element && target.closest("a, button") !== null;
}

function openNewTab(href: string) {
  window.open(href, "_blank", "noopener");
}
