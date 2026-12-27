import { isDeadlineUrgent } from "@housekeeping/domain/entry";
import {
  AlertTriangle,
  Ban,
  Calendar,
  Check,
  Clock,
  FileText,
  Hourglass,
  Sparkles,
} from "lucide-react";
import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { formatDisplayDate, getLocalToday } from "./dates";
import { useUpdateEntryMutation } from "./queries";
import { QuickDatePopover } from "./quick-date-popover";
import { useUndo } from "./use-undo";
import { createEntryUndoAction } from "./undo-model";

export interface EntryRowProps {
  entry: Entry;
  selected?: boolean;
  onSelect: (entry: Entry) => void;
}

export function EntryRow({ entry, selected = false, onSelect }: Readonly<EntryRowProps>) {
  const updateMutation = useUpdateEntryMutation();
  const { showUndo } = useUndo();
  const today = getLocalToday();
  const isDone = entry.status === "done";
  const isDropped = entry.status === "dropped";
  const isWaiting = entry.status === "waiting";
  const isSomeday = entry.status === "someday";

  async function handleSetStatus(nextStatus: EntryStatus) {
    const updated = await updateMutation.mutateAsync({
      id: entry.id,
      body: { status: nextStatus },
    });
    const action = createEntryUndoAction({ entry, next: updated });
    if (action !== null) {
      showUndo(action);
    }
  }

  async function handleApplyDate(patch: Readonly<{ date: string | null; time?: string | null }>) {
    const updated = await updateMutation.mutateAsync({
      id: entry.id,
      body: patch,
    });
    const action = createEntryUndoAction({ entry, next: updated });
    if (action !== null) {
      showUndo(action);
    }
  }

  return (
    <div
      className={cn(
        "relative flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/60 md:items-center md:px-6 md:py-1.5",
        selected && "bg-secondary/60",
      )}
    >
      <button
        type="button"
        aria-label={isDone ? `Reopen ${entry.title}` : `Mark ${entry.title} done`}
        onClick={() => handleSetStatus(isDone ? "open" : "done")}
        disabled={updateMutation.isPending}
        className={cn(
          "relative mt-0.5 hidden size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors after:absolute after:-inset-2.5 md:mt-0 md:flex",
          isDone
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input hover:border-primary",
        )}
      >
        {isDone ? <Check className="size-3" /> : null}
      </button>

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

      <div className="hidden shrink-0 items-center gap-0.5 md:flex">
        <QuickDatePopover
          entryTitle={entry.title}
          date={entry.date}
          time={entry.time}
          today={today}
          disabled={updateMutation.isPending}
          onApply={handleApplyDate}
        />

        <button
          type="button"
          title={isWaiting ? "Reopen from Waiting" : "Waiting"}
          aria-label={
            isWaiting ? `Reopen ${entry.title} from Waiting` : `Move ${entry.title} to Waiting`
          }
          aria-pressed={isWaiting}
          disabled={updateMutation.isPending}
          onClick={() => handleSetStatus(isWaiting ? "open" : "waiting")}
          className={cn(
            "rounded-md p-2 transition-colors disabled:opacity-50",
            isWaiting
              ? "bg-secondary text-secondary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Hourglass className="size-4" />
        </button>

        <button
          type="button"
          title={isSomeday ? "Reopen from Someday" : "Someday"}
          aria-label={
            isSomeday ? `Reopen ${entry.title} from Someday` : `Move ${entry.title} to Someday`
          }
          aria-pressed={isSomeday}
          disabled={updateMutation.isPending}
          onClick={() => handleSetStatus(isSomeday ? "open" : "someday")}
          className={cn(
            "rounded-md p-2 transition-colors disabled:opacity-50",
            isSomeday
              ? "bg-secondary text-secondary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Sparkles className="size-4" />
        </button>

        <button
          type="button"
          title={isDropped ? "Reopen" : "Drop"}
          aria-label={isDropped ? `Reopen ${entry.title}` : `Drop ${entry.title}`}
          aria-pressed={isDropped}
          disabled={updateMutation.isPending}
          onClick={() => handleSetStatus(isDropped ? "open" : "dropped")}
          className={cn(
            "rounded-md p-2 transition-colors disabled:opacity-50",
            isDropped
              ? "bg-muted text-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-destructive",
          )}
        >
          <Ban className="size-4" />
        </button>
      </div>
    </div>
  );
}
