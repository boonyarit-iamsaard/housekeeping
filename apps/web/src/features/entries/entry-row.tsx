import { addCalendarDays, isValidIsoMonth } from "@housekeeping/domain/entry";
import {
  AlertTriangle,
  Ban,
  Calendar,
  Check,
  Clock,
  FileText,
  Hourglass,
  Inbox,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import {
  formatDisplayDate,
  getLocalNextMonth,
  getLocalNextWeek,
  getLocalToday,
  getLocalTomorrow,
} from "./dates";
import { useUpdateEntryMutation } from "./queries";

type CustomDatePrecision = "day" | "month";

export interface EntryRowProps {
  entry: Entry;
  onSelect: (entry: Entry) => void;
}

export function EntryRow({ entry, onSelect }: Readonly<EntryRowProps>) {
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [precision, setPrecision] = useState<CustomDatePrecision>("day");
  const [customDate, setCustomDate] = useState("");
  const [customTime, setCustomTime] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);
  const updateMutation = useUpdateEntryMutation();
  const today = getLocalToday();
  const isDone = entry.status === "done";
  const isDropped = entry.status === "dropped";
  const isWaiting = entry.status === "waiting";
  const isSomeday = entry.status === "someday";

  useEffect(() => {
    if (!dateMenuOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDateMenuOpen(false);
      }
    }
    function handlePointerDown(event: MouseEvent) {
      if (
        popoverRef.current !== null &&
        event.target instanceof Node &&
        !popoverRef.current.contains(event.target)
      ) {
        setDateMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [dateMenuOpen]);

  function openDateMenu() {
    if (dateMenuOpen) {
      setDateMenuOpen(false);
      return;
    }
    if (entry.date !== null && isValidIsoMonth(entry.date)) {
      setPrecision("month");
      setCustomDate(entry.date);
      setCustomTime("");
    } else {
      setPrecision("day");
      setCustomDate(entry.date ?? today);
      setCustomTime(entry.time ?? "");
    }
    setDateMenuOpen(true);
  }

  function handlePrecisionChange(nextPrecision: CustomDatePrecision) {
    setPrecision(nextPrecision);
    if (nextPrecision === "month") {
      setCustomDate((prev) => (prev.length >= 7 ? prev.slice(0, 7) : today.slice(0, 7)));
      setCustomTime("");
      return;
    }
    if (customDate.length === 0 || isValidIsoMonth(customDate)) {
      setCustomDate(today);
    }
  }

  async function handleSetStatus(nextStatus: EntryStatus) {
    await updateMutation.mutateAsync({
      id: entry.id,
      body: { status: nextStatus },
    });
  }

  async function handleQuickDate(nextDate: string | null) {
    setDateMenuOpen(false);
    await updateMutation.mutateAsync({
      id: entry.id,
      body: { date: nextDate },
    });
  }

  async function handleApplyCustomDate() {
    if (customDate.length === 0) {
      return;
    }
    setDateMenuOpen(false);
    if (precision === "month") {
      await updateMutation.mutateAsync({
        id: entry.id,
        body: { date: customDate.slice(0, 7) },
      });
      return;
    }
    await updateMutation.mutateAsync({
      id: entry.id,
      body: {
        date: customDate,
        time: customTime.length > 0 ? customTime : null,
      },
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

      <div ref={popoverRef} className="relative flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          title="Re-date"
          aria-label={`Re-date ${entry.title}`}
          disabled={updateMutation.isPending}
          onClick={openDateMenu}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
        >
          <Calendar className="size-4" />
        </button>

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

        {dateMenuOpen ? (
          <div
            className="absolute right-0 top-9 z-30 w-60 rounded-lg border border-border bg-card p-1.5 shadow-lg"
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

            <div className="my-1.5 border-t border-border" />

            <div className="space-y-2 px-1.5 pb-1">
              <div className="flex gap-1" role="group" aria-label="Date precision">
                <Button
                  type="button"
                  size="sm"
                  variant={precision === "day" ? "default" : "outline"}
                  aria-pressed={precision === "day"}
                  onClick={() => handlePrecisionChange("day")}
                  className="h-7 flex-1 text-xs"
                >
                  Day
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={precision === "month" ? "default" : "outline"}
                  aria-pressed={precision === "month"}
                  onClick={() => handlePrecisionChange("month")}
                  className="h-7 flex-1 text-xs"
                >
                  Month
                </Button>
              </div>

              {precision === "day" ? (
                <div className="space-y-1.5">
                  <Input
                    aria-label="Custom date"
                    type="date"
                    value={customDate}
                    onChange={(event) => setCustomDate(event.target.value)}
                    className="h-8 text-xs"
                  />
                  <Input
                    aria-label="Custom time"
                    type="time"
                    value={customTime}
                    onChange={(event) => setCustomTime(event.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              ) : (
                <Input
                  aria-label="Custom month"
                  type="month"
                  value={customDate.slice(0, 7)}
                  onChange={(event) => setCustomDate(event.target.value)}
                  className="h-8 text-xs"
                />
              )}

              <Button
                type="button"
                size="sm"
                className="h-7 w-full text-xs"
                disabled={customDate.length === 0 || updateMutation.isPending}
                onClick={handleApplyCustomDate}
              >
                Apply
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
