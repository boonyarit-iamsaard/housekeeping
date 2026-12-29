import { isClosedEntryStatus, isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle, Clock } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { formatDisplayDate, getLocalToday } from "./dates";
import { EntryBullet } from "./entry-bullet";
import { EntryRowActions } from "./entry-row-actions";
import { OverdueLabel } from "./overdue-label";
import { describeEntryKind, STATUS_DISPLAY } from "./status-display";
import { useEntryRowPatch } from "./use-entry-row-patch";

export interface EntryRowProps {
  entry: Entry;
  selected?: boolean;
  onSelect: (entry: Entry) => void;
}

export function EntryRow({ entry, selected = false, onSelect }: Readonly<EntryRowProps>) {
  const { applyRowPatch, isPending } = useEntryRowPatch(entry);
  const today = getLocalToday();
  const { label: statusLabel, icon: StatusIcon } = STATUS_DISPLAY[entry.status];

  return (
    <div
      className={cn(
        "relative flex items-start gap-3 px-4 py-3 transition-colors group-first/item:rounded-t-xl group-last/item:rounded-b-xl md:items-center md:px-6 md:py-1.5",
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

        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground @3xl:mt-0 @3xl:max-w-[55%] @3xl:justify-end">
          {entry.status === "open" || entry.status === "done" ? null : (
            <span className="inline-flex items-center gap-1">
              {StatusIcon === null ? null : <StatusIcon className="size-3" />}
              {statusLabel}
            </span>
          )}

          {entry.deadline !== null ? (
            <span
              className={cn(
                "inline-flex items-center gap-1",
                isDeadlineUrgent({ status: entry.status, deadline: entry.deadline, today }) &&
                  "font-medium text-destructive",
              )}
            >
              <AlertTriangle className="size-3" />
              Deadline {formatDisplayDate(entry.deadline)}
            </span>
          ) : null}

          <OverdueLabel entry={entry} />

          {entry.time !== null ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {entry.time}
            </span>
          ) : null}

          {entry.date !== null ? <span>{formatDisplayDate(entry.date)}</span> : null}

          <span>{entry.area.name}</span>

          {entry.tags.map((tag) => (
            <span key={tag.id}>#{tag.name}</span>
          ))}
        </div>
      </button>

      <div className="hidden md:block">
        <EntryRowActions entry={entry} isPending={isPending} onPatch={applyRowPatch} />
      </div>
    </div>
  );
}
