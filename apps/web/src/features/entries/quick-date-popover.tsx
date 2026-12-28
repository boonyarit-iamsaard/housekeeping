import type { DatePrecision } from "@housekeeping/domain/entry";
import { Calendar as CalendarIcon, Inbox } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { MonthGrid } from "@/components/ui/month-grid";
import { cn } from "@/core/ui/cn";
import { useEscapeLayer } from "@/core/ui/escape-stack";
import type { EntryDateDraft } from "./date-draft";
import {
  createEntryDateDraft,
  setEntryDatePrecision,
  setEntryDateValue,
  setEntryTimeValue,
  toEntryDatePatch,
} from "./date-draft";
import { getLocalNextMonth, getLocalNextWeek, getLocalTomorrow } from "./dates";

interface CreateInitialDraftInput {
  date: string | null;
  time: string | null;
  today: string;
}

function createInitialDraft({
  date,
  time,
  today,
}: Readonly<CreateInitialDraftInput>): EntryDateDraft {
  const draft = createEntryDateDraft({ date, time });
  if (draft.precision === "none") {
    return setEntryDatePrecision({ draft, precision: "day", today });
  }
  return draft;
}

export interface QuickDatePopoverProps {
  entryTitle: string;
  date: string | null;
  time: string | null;
  today: string;
  disabled: boolean;
  /** Many Entries at once: a labelled button, and no Time, so each Entry keeps its own. */
  variant?: "row" | "bulk";
  onApply: (patch: { date: string | null; time?: string | null }) => Promise<void>;
}

export function QuickDatePopover({
  entryTitle,
  date,
  time,
  today,
  disabled,
  variant = "row",
  onApply,
}: Readonly<QuickDatePopoverProps>) {
  const isBulk = variant === "bulk";
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<EntryDateDraft>(() =>
    createInitialDraft({ date, time, today }),
  );
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEscapeLayer(open, () => {
    triggerRef.current?.focus();
    setOpen(false);
  });

  useEffect(() => {
    if (!open) {
      return;
    }
    function handlePointerDown(event: MouseEvent) {
      if (
        popoverRef.current !== null &&
        event.target instanceof Node &&
        !popoverRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    setDraft(createInitialDraft({ date, time, today }));
    setOpen(true);
  }

  function handlePrecisionChange(nextPrecision: DatePrecision) {
    setDraft((prev) => setEntryDatePrecision({ draft: prev, precision: nextPrecision, today }));
  }

  async function handlePreset(nextDate: string | null) {
    setOpen(false);
    await onApply({ date: nextDate });
  }

  async function handleApplyCustomDate() {
    if (draft.precision === "none" || draft.date.length === 0) {
      return;
    }
    setOpen(false);
    const patch = toEntryDatePatch(draft);
    await onApply(isBulk ? { date: patch.date } : patch);
  }

  return (
    <div ref={popoverRef} className="[anchor-scope:--date-menu]">
      <button
        ref={triggerRef}
        type="button"
        title={isBulk ? undefined : "Re-date"}
        aria-label={isBulk ? `Set date of ${entryTitle}` : `Re-date ${entryTitle}`}
        aria-expanded={open}
        disabled={disabled}
        onClick={toggleMenu}
        className={cn(
          "rounded-md [anchor-name:--date-menu] hover:bg-muted hover:text-foreground disabled:opacity-50",
          isBulk
            ? "inline-flex h-8 items-center gap-1.5 whitespace-nowrap px-2 text-xs font-medium"
            : "p-2 text-muted-foreground",
        )}
      >
        <CalendarIcon className={isBulk ? "size-3.5 @max-lg:hidden" : "size-4"} />
        {isBulk ? "Set date" : null}
      </button>

      {open ? (
        <div
          // Opens on the side of its button with more room, and scrolls when even that is short.
          className="fixed z-50 my-1 max-h-[calc(100%-0.5rem)] w-max overflow-y-auto rounded-lg border surface-sheet p-1.5 shadow-lg sm:flex [position-anchor:--date-menu] [position-area:bottom_span-left] [position-try:most-height_flip-block]"
          role="group"
          aria-label="Date options"
        >
          <div role="menu" className="sm:w-36">
            <button
              type="button"
              role="menuitem"
              onClick={() => handlePreset(today)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted"
            >
              Today
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handlePreset(getLocalTomorrow(today))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted"
            >
              Tomorrow
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handlePreset(getLocalNextWeek(today))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted"
            >
              Next week
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handlePreset(getLocalNextMonth(today))}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted"
            >
              Next month
            </button>
            {isBulk ? null : (
              <button
                type="button"
                role="menuitem"
                onClick={() => handlePreset(null)}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Inbox className="size-3.5" />
                Clear (Inbox)
              </button>
            )}
          </div>

          <div className="my-1.5 border-t sm:mx-1.5 sm:my-0 sm:border-t-0 sm:border-l" />

          <div className="space-y-2 p-1">
            <div className="flex gap-1" role="group" aria-label="Date precision">
              <Button
                type="button"
                size="sm"
                variant={draft.precision === "day" ? "default" : "outline"}
                aria-pressed={draft.precision === "day"}
                onClick={() => handlePrecisionChange("day")}
                className="h-7 flex-1 text-xs"
              >
                Day
              </Button>
              <Button
                type="button"
                size="sm"
                variant={draft.precision === "month" ? "default" : "outline"}
                aria-pressed={draft.precision === "month"}
                onClick={() => handlePrecisionChange("month")}
                className="h-7 flex-1 text-xs"
              >
                Month
              </Button>
            </div>

            {draft.precision === "day" ? (
              <div className="space-y-1.5">
                <Calendar
                  label="Custom date"
                  value={draft.date}
                  today={today}
                  onSelect={(nextDate) => setDraft((prev) => setEntryDateValue(prev, nextDate))}
                />
                {isBulk ? null : (
                  <Input
                    aria-label="Custom time"
                    type="time"
                    value={draft.time}
                    onChange={(event) =>
                      setDraft((prev) => setEntryTimeValue(prev, event.target.value))
                    }
                    className="h-8"
                  />
                )}
              </div>
            ) : null}
            {draft.precision === "month" ? (
              <MonthGrid
                label="Custom month"
                value={draft.date}
                today={today}
                onSelect={(month) => setDraft((prev) => setEntryDateValue(prev, month))}
                className="w-77 md:w-70"
              />
            ) : null}

            <Button
              type="button"
              size="sm"
              className="h-7 w-full text-xs"
              disabled={draft.precision === "none" || draft.date.length === 0 || disabled}
              onClick={handleApplyCustomDate}
            >
              Apply
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
