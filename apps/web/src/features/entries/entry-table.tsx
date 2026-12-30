import { isClosedEntryStatus } from "@housekeeping/domain/entry";
import { ArrowDown, ArrowUp, ArrowUpDown, Clock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { BulkActions } from "./bulk-actions";
import { formatDisplayDate, getLocalToday } from "./dates";
import { DeadlineLabel } from "./deadline-label";
import { EntryBullet } from "./entry-bullet";
import { EntryDetailsLine } from "./entry-details-line";
import { EntryRowActions } from "./entry-row-actions";
import type { EntryTableView } from "./entry-table-config";
import {
  formatSortOptionValue,
  getRowActionsRightClass,
  getSortOptions,
  getTableColumns,
  parseSortOptionValue,
} from "./entry-table-config";
import { OverdueLabel } from "./overdue-label";
import type { EntrySort, EntrySortColumn, SortDirection } from "./queries";
import { SelectAllCheckbox } from "./select-all-checkbox";
import { describeEntryKind, STATUS_DISPLAY } from "./status-display";
import { useBulkSelection } from "./use-bulk-selection";
import { useEntryRowPatch } from "./use-entry-row-patch";

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const satisfies Record<
  SortDirection,
  string
>;

function SortDirectionIcon({ direction }: Readonly<{ direction: SortDirection | undefined }>) {
  if (direction === "desc") {
    return <ArrowDown aria-hidden="true" className="size-3" />;
  }
  if (direction === "asc") {
    return <ArrowUp aria-hidden="true" className="size-3" />;
  }
  return (
    <ArrowUpDown
      aria-hidden="true"
      className="size-3 opacity-60 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100"
    />
  );
}

export interface EntryTableProps {
  entries: readonly Entry[];
  label: string;
  view: EntryTableView;
  openEntryId: string | undefined;
  onOpenEntry: (id: string) => void;
  sort?: EntrySort;
  /** Leave out for a table whose order is fixed. */
  onSortChange?: (sort: EntrySort | undefined) => void;
}

export function EntryTable({
  entries,
  label,
  view,
  openEntryId,
  onOpenEntry,
  sort,
  onSortChange,
}: Readonly<EntryTableProps>) {
  const { selectedIds, isCheckDisabled, toggle, selectAll, bulkActions } =
    useBulkSelection(entries);
  const columns = getTableColumns(view);
  const columnIds = new Set(columns.map((column) => column.id));
  const sortOptions = getSortOptions(view);

  return (
    <div>
      <BulkActions {...bulkActions} />
      <div className="@container mx-3 mt-3 md:mx-6">
        <div className="surface-sheet rounded-xl border">
          <table aria-label={label} className="w-full table-fixed text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="w-10 rounded-tl-xl @4xl:w-12">
                  {/* oxlint-disable-next-line jsx-a11y/label-has-associated-control -- the checkbox is inside SelectAllCheckbox */}
                  <label className="flex h-10 items-center pl-4 @4xl:h-9 @4xl:pl-6">
                    <SelectAllCheckbox {...selectAll} />
                  </label>
                </th>
                <th scope="col" className="w-8 @4xl:w-9">
                  <span className="sr-only">Done</span>
                </th>
                {columns.map((column, index) => {
                  const isTitle = column.id === "title";
                  const isLast = index === columns.length - 1;
                  if (isTitle) {
                    return (
                      <EntryTitleColumnHeader
                        key={column.id}
                        label={column.label}
                        sort={sort}
                        sortOptions={sortOptions}
                        onSortChange={onSortChange}
                      />
                    );
                  }
                  return (
                    <EntryColumnHeader
                      key={column.id}
                      column={column.id}
                      label={column.label}
                      className={cn(
                        "hidden @4xl:table-cell",
                        column.className,
                        isLast && "rounded-tr-xl",
                      )}
                      sort={sort}
                      onSortChange={onSortChange}
                    />
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y">
              {entries.map((entry) => (
                <EntryTableRow
                  key={entry.id}
                  entry={entry}
                  view={view}
                  showStatus={columnIds.has("status")}
                  showDate={columnIds.has("date")}
                  selected={entry.id === openEntryId}
                  checked={selectedIds.has(entry.id)}
                  checkDisabled={isCheckDisabled(entry.id)}
                  onToggleChecked={() => toggle(entry)}
                  onOpen={() => onOpenEntry(entry.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface EntryTitleColumnHeaderProps {
  label: string;
  sort?: EntrySort;
  sortOptions: readonly { value: string; label: string }[];
  onSortChange?: (sort: EntrySort | undefined) => void;
}

function EntryTitleColumnHeader({
  label,
  sort,
  sortOptions,
  onSortChange,
}: Readonly<EntryTitleColumnHeaderProps>) {
  if (onSortChange === undefined) {
    return (
      <th scope="col" className="h-10 pr-3 font-medium @max-4xl:rounded-tr-xl @4xl:h-9">
        {label}
      </th>
    );
  }
  const direction = sort?.column === "title" ? sort.direction : undefined;
  return (
    <th
      scope="col"
      aria-sort={direction === undefined ? "none" : ARIA_SORT[direction]}
      className="pr-3 font-medium @max-4xl:rounded-tr-xl"
    >
      <div className="flex h-10 items-center justify-between gap-2 @4xl:hidden">
        <span className="sr-only">{label}</span>
        <Select
          items={sortOptions}
          value={formatSortOptionValue(sort)}
          onValueChange={(value) => onSortChange(parseSortOptionValue(value ?? ""))}
        >
          <SelectTrigger
            aria-label="Sort entries"
            className="h-7.5 w-auto max-w-44 gap-1.5 rounded-sm px-2 text-xs font-medium text-foreground md:text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sortOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <button
        type="button"
        onClick={() =>
          onSortChange({ column: "title", direction: direction === "asc" ? "desc" : "asc" })
        }
        className={cn(
          "group/sort -ml-1.5 hidden h-9 items-center gap-1 rounded-sm px-1.5 hover:text-foreground @4xl:inline-flex",
          direction !== undefined && "text-foreground",
        )}
      >
        {label}
        <SortDirectionIcon direction={direction} />
      </button>
    </th>
  );
}

interface EntryColumnHeaderProps {
  column: EntrySortColumn;
  label: string;
  className?: string;
  sort?: EntrySort;
  onSortChange?: (sort: EntrySort | undefined) => void;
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
  const direction = sort?.column === column ? sort.direction : undefined;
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
        <SortDirectionIcon direction={direction} />
      </button>
    </th>
  );
}

interface EntryTableRowProps {
  entry: Entry;
  view: EntryTableView;
  showStatus: boolean;
  showDate: boolean;
  /** Its details are open. */
  selected: boolean;
  /** It is part of the bulk selection. */
  checked: boolean;
  checkDisabled: boolean;
  onToggleChecked: () => void;
  onOpen: () => void;
}

function EntryTableRow({
  entry,
  view,
  showStatus,
  showDate,
  selected,
  checked,
  checkDisabled,
  onToggleChecked,
  onOpen,
}: Readonly<EntryTableRowProps>) {
  const { applyRowPatch, isPending } = useEntryRowPatch(entry);
  const today = getLocalToday();
  const isClosed = isClosedEntryStatus(entry.status);
  const { label: statusLabel, icon: StatusIcon } = STATUS_DISPLAY[entry.status];

  return (
    <tr
      className={cn(
        // Opaque on cells so rounded bottom corners stay clean and row actions inherit the fill.
        "group/row relative *:transition-colors",
        selected || checked
          ? "*:bg-selected"
          : "*:bg-background hover:*:bg-[color-mix(in_oklab,var(--muted)_60%,var(--background))]",
      )}
    >
      <td className="h-11 group-last/row:rounded-bl-xl">
        <label className="relative z-10 flex h-10 items-center pl-4 @4xl:pl-6">
          <input
            type="checkbox"
            aria-label={`Select ${entry.title}`}
            checked={checked}
            disabled={checkDisabled}
            onChange={onToggleChecked}
          />
        </label>
      </td>

      <td className="pl-1">
        <div className="relative z-10 w-5">
          <EntryBullet entry={entry} isPending={isPending} onPatch={applyRowPatch} />
        </div>
      </td>

      <td className="py-2 pr-3 group-last/row:@max-4xl:rounded-br-xl @4xl:py-1.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          {/* The button's overlay makes the whole row open the Entry. */}
          <button
            type="button"
            data-entry-trigger={entry.id}
            aria-current={selected ? "true" : undefined}
            aria-description={describeEntryKind(entry)}
            onClick={onOpen}
            className="min-w-0 max-w-full rounded-sm text-left after:absolute after:inset-0"
          >
            <span
              className={cn(
                // The line height keeps the tone marks of a hidden third Thai line out of view.
                "line-clamp-2 min-w-0 break-words leading-5.5",
                selected ? "font-bold" : "font-medium",
                isClosed && "text-muted-foreground line-through",
              )}
            >
              {entry.title}
            </span>
          </button>
          {entry.tags.map((tag) => (
            <span
              key={tag.id}
              className="hidden max-w-full truncate text-xs text-muted-foreground @4xl:inline"
            >
              #{tag.name}
            </span>
          ))}
        </div>

        <EntryDetailsLine
          entry={entry}
          today={today}
          omitStatus={view !== "all"}
          className="mt-0.5 @4xl:hidden"
        />

        {/*
         * Shown on hover or keyboard focus, over the Area only in wide tables. With a touch
         * screen they always show, on their own line while the table is narrow.
         */}
        <div
          className={cn(
            "relative z-10 mt-1 w-fit max-w-full has-aria-expanded:z-50",
            "@4xl:absolute @4xl:inset-y-0 @4xl:mt-0 @4xl:flex @4xl:items-center",
            "hover-only:absolute hover-only:inset-y-px hover-only:@max-4xl:right-3 hover-only:mt-0 hover-only:flex hover-only:items-center",
            getRowActionsRightClass(view),
            "hover-only:bg-inherit hover-only:opacity-0",
            "hover-only:group-hover/row:opacity-100 hover-only:focus-within:opacity-100 hover-only:has-aria-expanded:opacity-100",
          )}
        >
          <EntryRowActions entry={entry} isPending={isPending} onPatch={applyRowPatch} />
        </div>
      </td>

      {showStatus ? (
        <td className="hidden pr-3 text-xs text-muted-foreground @4xl:table-cell">
          <span className="inline-flex items-center gap-1">
            {StatusIcon === null ? null : <StatusIcon className="size-3" />}
            {statusLabel}
          </span>
        </td>
      ) : null}

      <td className="hidden pr-3 text-xs text-muted-foreground @4xl:table-cell @4xl:pr-48 hover-only:@4xl:pr-42">
        <span className="block truncate">{entry.area.name}</span>
      </td>

      {showDate ? (
        <td className="hidden py-1 pr-3 text-xs text-muted-foreground @4xl:table-cell">
          {entry.date !== null ? <div>{formatDisplayDate(entry.date)}</div> : null}
          {entry.time !== null ? (
            <div className="flex items-center gap-1">
              <Clock className="size-3" />
              {entry.time}
            </div>
          ) : null}
          <OverdueLabel entry={entry} />
        </td>
      ) : null}

      <td className="hidden pr-3 text-xs text-muted-foreground group-last/row:rounded-br-xl @4xl:table-cell">
        <DeadlineLabel entry={entry} today={today} />
      </td>
    </tr>
  );
}
