import { isClosedEntryStatus } from "@housekeeping/domain/entry";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { getLocalToday } from "./dates";
import { EntryBullet } from "./entry-bullet";
import type { EntryDetailsOmissions } from "./entry-details";
import { EntryDetailsLine } from "./entry-details-line";
import { EntryRowActions } from "./entry-row-actions";
import { EntryRowActionsSheet } from "./entry-row-actions-sheet";
import { describeEntryKind } from "./status-display";
import { useEntryRowPatch } from "./use-entry-row-patch";

export interface EntryRowProps extends EntryDetailsOmissions {
  entry: Entry;
  selected?: boolean;
  onSelect: (entry: Entry) => void;
}

export function EntryRow({
  entry,
  selected = false,
  onSelect,
  omitStatus,
  omitMonthDate,
}: Readonly<EntryRowProps>) {
  const { applyRowPatch, isPending } = useEntryRowPatch(entry);
  const today = getLocalToday();

  return (
    <div
      className={cn(
        "relative flex items-start gap-3 px-4 py-3 pr-1 transition-colors group-first/item:rounded-t-xl group-last/item:rounded-b-xl md:items-center md:px-6 md:py-1.5",
        selected ? "bg-selected" : "hover:bg-muted/60",
      )}
    >
      <div className="mt-0.75 md:mt-0">
        <EntryBullet entry={entry} isPending={isPending} onPatch={applyRowPatch} />
      </div>

      <button
        type="button"
        data-entry-trigger={entry.id}
        aria-current={selected ? "true" : undefined}
        aria-description={describeEntryKind(entry)}
        onClick={() => onSelect(entry)}
        className="min-w-0 flex-1 rounded-sm text-left @3xl:flex @3xl:items-center @3xl:gap-4"
      >
        <div className="min-w-0 @3xl:flex-1">
          <span
            className={cn(
              // The line height keeps the tone marks of a hidden third Thai line out of view.
              "line-clamp-2 text-base/6.5 md:truncate md:text-sm",
              selected ? "font-bold" : "font-medium",
              isClosedEntryStatus(entry.status) && "text-muted-foreground line-through",
            )}
          >
            {entry.title}
          </span>
        </div>

        <EntryDetailsLine
          entry={entry}
          today={today}
          omitStatus={omitStatus}
          omitMonthDate={omitMonthDate}
          className="mt-1 @3xl:mt-0 @3xl:max-w-[40%] @3xl:justify-end"
        />
      </button>

      <div className="shrink-0 md:hidden">
        <EntryRowActionsSheet entry={entry} isPending={isPending} onPatch={applyRowPatch} />
      </div>

      <div className="hidden md:block">
        <EntryRowActions entry={entry} isPending={isPending} onPatch={applyRowPatch} />
      </div>
    </div>
  );
}
