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

export interface EntryRowProps {
  entry: Entry;
  onSelect: (entry: Entry) => void;
}

export function EntryRow({ entry, onSelect }: Readonly<EntryRowProps>) {
  const updateMutation = useUpdateEntryMutation();
  const today = getLocalToday();
  const isDone = entry.status === "done";
  const isDropped = entry.status === "dropped";
  const isWaiting = entry.status === "waiting";
  const isSomeday = entry.status === "someday";

  async function handleSetStatus(nextStatus: EntryStatus) {
    await updateMutation.mutateAsync({
      id: entry.id,
      body: { status: nextStatus },
    });
  }

  async function handleApplyDate(patch: Readonly<{ date: string | null; time?: string | null }>) {
    await updateMutation.mutateAsync({
      id: entry.id,
      body: patch,
    });
  }

  return (
    <div className="relative flex items-start gap-3 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:bg-muted/40">
      <button
        type="button"
        aria-label={isDone ? `Reopen ${entry.title}` : `Mark ${entry.title} done`}
        onClick={() => handleSetStatus(isDone ? "open" : "done")}
        disabled={updateMutation.isPending}
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
          isDone
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input hover:border-primary",
        )}
      >
        {isDone ? <Check className="size-3" /> : null}
      </button>

      <button type="button" onClick={() => onSelect(entry)} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          {entry.type === "note" ? (
            <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-label="Note" />
          ) : null}
          {entry.type === "event" ? (
            <Calendar className="size-3.5 shrink-0 text-muted-foreground" aria-label="Event" />
          ) : null}
          <span
            className={cn(
              "truncate text-sm font-medium",
              (isDone || isDropped) && "line-through opacity-60",
            )}
          >
            {entry.title}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {isWaiting ? (
            <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-secondary-foreground">
              <Hourglass className="size-3" />
              Waiting
            </span>
          ) : null}

          {isSomeday ? (
            <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-secondary-foreground">
              <Sparkles className="size-3" />
              Someday
            </span>
          ) : null}

          {isDropped ? (
            <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
              <Ban className="size-3" />
              Dropped
            </span>
          ) : null}

          {entry.deadline !== null ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium",
                isDeadlineUrgent({ status: entry.status, deadline: entry.deadline, today })
                  ? "bg-destructive/10 text-destructive"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <AlertTriangle className="size-3" />
              Deadline {formatDisplayDate(entry.deadline)}
            </span>
          ) : null}

          {entry.isStale ? (
            <span className="inline-flex items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 font-medium text-destructive">
              Stale ({entry.daysOverdue}d)
            </span>
          ) : null}

          {!entry.isStale && entry.daysOverdue !== null && entry.daysOverdue > 0 ? (
            <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
              {entry.daysOverdue}d overdue
            </span>
          ) : null}

          {entry.time !== null ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {entry.time}
            </span>
          ) : null}

          {entry.date !== null ? <span>{formatDisplayDate(entry.date)}</span> : null}

          <span className="rounded bg-muted px-1.5 py-0.5">{entry.area.name}</span>

          {entry.tags.map((tag) => (
            <span
              key={tag.id}
              className="rounded-full bg-secondary/70 px-1.5 py-0.5 text-secondary-foreground"
            >
              #{tag.name}
            </span>
          ))}
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-0.5">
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
            "rounded-md p-1.5 transition-colors disabled:opacity-50",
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
            "rounded-md p-1.5 transition-colors disabled:opacity-50",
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
            "rounded-md p-1.5 transition-colors disabled:opacity-50",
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
