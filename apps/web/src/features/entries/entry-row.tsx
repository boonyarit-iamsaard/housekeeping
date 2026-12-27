import { isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle, Ban, Calendar, Clock, FileText, Hourglass, Sparkles } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { formatDisplayDate, getLocalToday } from "./dates";
import { EntryDoneToggle, EntryRowActions } from "./entry-row-actions";
import { useEntryRowPatch } from "./use-entry-row-patch";

export interface EntryRowProps {
  entry: Entry;
  selected?: boolean;
  onSelect: (entry: Entry) => void;
}

export function EntryRow({ entry, selected = false, onSelect }: Readonly<EntryRowProps>) {
  const { applyRowPatch, isPending } = useEntryRowPatch(entry);
  const today = getLocalToday();
  const isDone = entry.status === "done";
  const isDropped = entry.status === "dropped";
  const isWaiting = entry.status === "waiting";
  const isSomeday = entry.status === "someday";

  return (
    <div
      className={cn(
        "relative flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/60 md:items-center md:px-6 md:py-1.5",
        selected && "bg-secondary/60",
      )}
    >
      <div className="hidden md:block">
        <EntryDoneToggle entry={entry} isPending={isPending} onPatch={applyRowPatch} />
      </div>

      <button
        type="button"
        data-entry-trigger={entry.id}
        aria-current={selected ? "true" : undefined}
        onClick={() => onSelect(entry)}
        className="min-w-0 flex-1 rounded-sm text-left md:flex md:items-center md:gap-4"
      >
        <div className="flex min-w-0 items-start gap-2 md:flex-1 md:items-center">
          {entry.type === "note" ? (
            <FileText
              className="mt-1.25 size-3.5 shrink-0 text-muted-foreground md:mt-0"
              aria-label="Note"
            />
          ) : null}
          {entry.type === "event" ? (
            <Calendar
              className="mt-1.25 size-3.5 shrink-0 text-primary md:mt-0"
              aria-label="Event"
            />
          ) : null}
          <span
            className={cn(
              "line-clamp-2 text-base font-medium md:truncate md:text-sm",
              (isDone || isDropped) && "text-muted-foreground line-through",
            )}
          >
            {entry.title}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground md:mt-0 md:max-w-[55%] md:justify-end">
          {isWaiting ? (
            <span className="inline-flex items-center gap-1">
              <Hourglass className="size-3" />
              Waiting
            </span>
          ) : null}

          {isSomeday ? (
            <span className="inline-flex items-center gap-1">
              <Sparkles className="size-3" />
              Someday
            </span>
          ) : null}

          {isDropped ? (
            <span className="inline-flex items-center gap-1">
              <Ban className="size-3" />
              Dropped
            </span>
          ) : null}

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

          {entry.isStale ? (
            <span className="font-medium text-destructive">Stale ({entry.daysOverdue}d)</span>
          ) : null}

          {!entry.isStale && entry.daysOverdue !== null && entry.daysOverdue > 0 ? (
            <span className="font-medium text-foreground">{entry.daysOverdue}d overdue</span>
          ) : null}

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
