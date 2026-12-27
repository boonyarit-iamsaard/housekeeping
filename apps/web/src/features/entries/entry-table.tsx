import { isDeadlineUrgent } from "@housekeeping/domain/entry";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  Calendar,
  Check,
  Clock,
  FileText,
  Hourglass,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { formatDisplayDate, getLocalToday } from "./dates";
import { EntryDoneToggle, EntryRowActions } from "./entry-row-actions";
import type { EntrySort, EntrySortColumn, SortDirection } from "./queries";
import { useEntryRowPatch } from "./use-entry-row-patch";

// The Area column makes room for the row actions once the table is wide enough.
const COLUMNS: readonly { id: EntrySortColumn; label: string; className?: string }[] = [
  { id: "title", label: "Title" },
  { id: "status", label: "Status", className: "w-19" },
  { id: "area", label: "Area", className: "w-24 @4xl:w-72" },
  { id: "date", label: "Date", className: "w-21" },
  { id: "deadline", label: "Deadline", className: "w-20" },
];

const STATUS_DISPLAY: Record<EntryStatus, { label: string; icon: LucideIcon | null }> = {
  open: { label: "Open", icon: null },
  waiting: { label: "Waiting", icon: Hourglass },
  someday: { label: "Someday", icon: Sparkles },
  done: { label: "Done", icon: Check },
  dropped: { label: "Dropped", icon: Ban },
};

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const satisfies Record<
  SortDirection,
  string
>;

export interface EntryTableProps {
  entries: readonly Entry[];
  label: string;
  openEntryId: string | undefined;
  onOpenEntry: (id: string) => void;
  sort?: EntrySort;
  /** Leave out for a table whose order is fixed. */
  onSortChange?: (sort: EntrySort) => void;
}

export function EntryTable({
  entries,
  label,
  openEntryId,
  onOpenEntry,
  sort,
  onSortChange,
}: Readonly<EntryTableProps>) {
  return (
    <div className="@container">
      <table aria-label={label} className="w-full table-fixed border-b text-left text-sm">
        <thead className="border-b text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-13">
              <span className="sr-only">Done</span>
            </th>
            {COLUMNS.map((column) => (
              <EntryColumnHeader
                key={column.id}
                column={column.id}
                label={column.label}
                className={column.className}
                sort={sort}
                onSortChange={onSortChange}
              />
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {entries.map((entry) => (
            <EntryTableRow
              key={entry.id}
              entry={entry}
              selected={entry.id === openEntryId}
              onOpen={() => onOpenEntry(entry.id)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface EntryColumnHeaderProps {
  column: EntrySortColumn;
  label: string;
  className?: string;
  sort?: EntrySort;
  onSortChange?: (sort: EntrySort) => void;
}

function EntryColumnHeader({
  column,
  label,
  className,
  sort,
  onSortChange,
}: Readonly<EntryColumnHeaderProps>) {
  if (onSortChange === undefined) {
    return (
      <th scope="col" className={cn("h-9 pr-3 font-medium", className)}>
        {label}
      </th>
    );
  }
  const direction = sort !== undefined && sort.column === column ? sort.direction : undefined;
  const SortIcon = direction === "desc" ? ArrowDown : ArrowUp;
  return (
    <th
      scope="col"
      aria-sort={direction === undefined ? "none" : ARIA_SORT[direction]}
      className={cn("pr-3 font-medium", className)}
    >
      <button
        type="button"
        onClick={() => onSortChange({ column, direction: direction === "asc" ? "desc" : "asc" })}
        className={cn(
          "group/sort -ml-1.5 inline-flex h-9 items-center gap-1 rounded-sm px-1.5 hover:text-foreground",
          direction !== undefined && "text-foreground",
        )}
      >
        {label}
        <SortIcon
          className={cn(
            "size-3",
            direction === undefined &&
              "opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60",
          )}
        />
      </button>
    </th>
  );
}

interface EntryTableRowProps {
  entry: Entry;
  selected: boolean;
  onOpen: () => void;
}

function EntryTableRow({ entry, selected, onOpen }: Readonly<EntryTableRowProps>) {
  const { applyRowPatch, isPending } = useEntryRowPatch(entry);
  const today = getLocalToday();
  const isClosed = entry.status === "done" || entry.status === "dropped";
  const { label: statusLabel, icon: StatusIcon } = STATUS_DISPLAY[entry.status];

  return (
    <tr
      className={cn(
        "group/row relative transition-colors hover:bg-muted/60",
        selected && "bg-secondary/60",
      )}
    >
      <td className="h-11 pl-6">
        <div className="relative z-10 w-5">
          <EntryDoneToggle entry={entry} isPending={isPending} onPatch={applyRowPatch} />
        </div>
      </td>

      <td className="py-1.5 pr-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          {/* The button's overlay makes the whole row open the Entry. */}
          <button
            type="button"
            data-entry-trigger={entry.id}
            aria-current={selected ? "true" : undefined}
            onClick={onOpen}
            className="flex min-w-0 max-w-full items-center gap-2 rounded-sm text-left after:absolute after:inset-0"
          >
            {entry.type === "note" ? (
              <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-label="Note" />
            ) : null}
            {entry.type === "event" ? (
              <Calendar className="size-3.5 shrink-0 text-primary" aria-label="Event" />
            ) : null}
            <span
              className={cn(
                "line-clamp-2 min-w-0 break-words font-medium",
                isClosed && "text-muted-foreground line-through",
              )}
            >
              {entry.title}
            </span>
          </button>
          {entry.tags.map((tag) => (
            <span key={tag.id} className="max-w-full truncate text-xs text-muted-foreground">
              #{tag.name}
            </span>
          ))}
        </div>

        {/*
         * Shown on hover or keyboard focus, over the Area only. With a touch screen they
         * always show, on their own line while the table is narrow.
         */}
        <div
          className={cn(
            "relative z-10 mt-1 w-fit has-aria-expanded:z-50",
            "@4xl:absolute @4xl:inset-y-0 @4xl:right-41 @4xl:mt-0 @4xl:flex @4xl:items-center",
            "hover-only:absolute hover-only:inset-y-0 hover-only:right-41 hover-only:mt-0 hover-only:flex hover-only:items-center",
            // Four 24px buttons are as wide as the Area column, so no other column is covered.
            "hover-only:@max-4xl:[&_button[title]]:p-1 hover-only:@max-4xl:*:gap-0",
            "hover-only:rounded-md hover-only:bg-muted hover-only:opacity-0",
            "hover-only:group-hover/row:opacity-100 hover-only:focus-within:opacity-100 hover-only:has-aria-expanded:opacity-100",
          )}
        >
          <EntryRowActions entry={entry} isPending={isPending} onPatch={applyRowPatch} />
        </div>
      </td>

      <td className="pr-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          {StatusIcon === null ? null : <StatusIcon className="size-3" />}
          {statusLabel}
        </span>
      </td>

      <td className="pr-3 text-xs text-muted-foreground @4xl:pr-42">
        <span className="block truncate">{entry.area.name}</span>
      </td>

      <td className="py-1 pr-3 text-xs text-muted-foreground">
        {entry.date !== null ? <div>{formatDisplayDate(entry.date)}</div> : null}
        {entry.time !== null ? (
          <div className="flex items-center gap-1">
            <Clock className="size-3" />
            {entry.time}
          </div>
        ) : null}
        {entry.isStale ? (
          <div className="font-medium text-destructive">Stale ({entry.daysOverdue}d)</div>
        ) : null}
        {!entry.isStale && entry.daysOverdue !== null && entry.daysOverdue > 0 ? (
          <div className="font-medium text-foreground">{entry.daysOverdue}d overdue</div>
        ) : null}
      </td>

      <td className="pr-3 text-xs text-muted-foreground">
        {entry.deadline !== null ? (
          <span
            className={cn(
              "inline-flex items-center gap-1",
              isDeadlineUrgent({ status: entry.status, deadline: entry.deadline, today }) &&
                "font-medium text-destructive",
            )}
          >
            <AlertTriangle className="size-3" />
            {formatDisplayDate(entry.deadline)}
          </span>
        ) : null}
      </td>
    </tr>
  );
}
