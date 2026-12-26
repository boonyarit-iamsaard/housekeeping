import type { DatePrecision } from "@housekeeping/domain/entry";
import { Calendar, Inbox } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  onApply: (patch: { date: string | null; time?: string | null }) => Promise<void>;
}

export function QuickDatePopover({
  entryTitle,
  date,
  time,
  today,
  disabled,
  onApply,
}: Readonly<QuickDatePopoverProps>) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<EntryDateDraft>(() =>
    createInitialDraft({ date, time, today }),
  );
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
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
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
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
    await onApply(toEntryDatePatch(draft));
  }

  return (
    <div ref={popoverRef} className="relative">
      <button
        type="button"
        title="Re-date"
        aria-label={`Re-date ${entryTitle}`}
        disabled={disabled}
        onClick={toggleMenu}
        className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
      >
        <Calendar className="size-4" />
      </button>

      {open ? (
        <div
          className="absolute right-0 top-9 z-30 w-60 rounded-lg border border-border bg-card p-1.5 shadow-lg"
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handlePreset(today)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
          >
            Today
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handlePreset(getLocalTomorrow(today))}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
          >
            Tomorrow
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handlePreset(getLocalNextWeek(today))}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
          >
            Next week
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handlePreset(getLocalNextMonth(today))}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted"
          >
            Next month
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handlePreset(null)}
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
                <Input
                  aria-label="Custom date"
                  type="date"
                  value={draft.date}
                  onChange={(event) =>
                    setDraft((prev) => setEntryDateValue(prev, event.target.value))
                  }
                  className="h-8 text-xs"
                />
                <Input
                  aria-label="Custom time"
                  type="time"
                  value={draft.time}
                  onChange={(event) =>
                    setDraft((prev) => setEntryTimeValue(prev, event.target.value))
                  }
                  className="h-8 text-xs"
                />
              </div>
            ) : null}
            {draft.precision === "month" ? (
              <Input
                aria-label="Custom month"
                type="month"
                value={draft.date}
                onChange={(event) =>
                  setDraft((prev) => setEntryDateValue(prev, event.target.value))
                }
                className="h-8 text-xs"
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
