import { addCalendarDays } from "@housekeeping/domain/entry";
import { AlertTriangle, Calendar, Check, Clock, FileText, Hourglass, Inbox } from "lucide-react";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import {
  formatDisplayDate,
  getLocalNextMonth,
  getLocalNextWeek,
  getLocalToday,
  getLocalTomorrow,
} from "./dates";
import { useUpdateEntryMutation } from "./queries";

export interface EntryRowProps {
  entry: Entry;
  onSelect: (entry: Entry) => void;
}

export function EntryRow({ entry, onSelect }: Readonly<EntryRowProps>) {
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const updateMutation = useUpdateEntryMutation();
  const today = getLocalToday();
  const isDone = entry.status === "done";

  async function handleToggleDone() {
    await updateMutation.mutateAsync({
      id: entry.id,
      body: { status: isDone ? "open" : "done" },
    });
  }

  async function handleQuickDate(nextDate: string | null) {
    setDateMenuOpen(false);
    await updateMutation.mutateAsync({
      id: entry.id,
      body: { date: nextDate },
    });
  }

  return (
    <div className="relative flex items-start gap-3 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:bg-muted/40">
      <button
        type="button"
        aria-label={isDone ? `Reopen ${entry.title}` : `Mark ${entry.title} done`}
        onClick={handleToggleDone}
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
          <span className={cn("truncate text-sm font-medium", isDone && "line-through opacity-60")}>
            {entry.title}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {entry.status === "waiting" ? (
            <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-secondary-foreground">
              <Hourglass className="size-3" />
              Waiting
            </span>
          ) : null}

          {entry.deadline !== null ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium",
                entry.deadline <= addCalendarDays(today, 7)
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
        </div>
      </button>

      <div className="relative shrink-0">
        <button
          type="button"
          aria-label={`Re-date ${entry.title}`}
          onClick={() => setDateMenuOpen((prev) => !prev)}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Calendar className="size-4" />
        </button>

        {dateMenuOpen ? (
          <div
            className="absolute right-0 top-9 z-30 w-44 rounded-lg border border-border bg-card p-1 shadow-lg"
            role="menu"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => handleQuickDate(today)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
            >
              Today
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleQuickDate(getLocalTomorrow(today))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
            >
              Tomorrow
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleQuickDate(getLocalNextWeek(today))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
            >
              Next week
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleQuickDate(getLocalNextMonth(today))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
            >
              Next month
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleQuickDate(null)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Inbox className="size-3.5" />
              Clear (Inbox)
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
