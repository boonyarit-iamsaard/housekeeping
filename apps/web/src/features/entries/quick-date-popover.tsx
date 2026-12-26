import { isValidIsoMonth } from "@housekeeping/domain/entry";
import { Calendar, Inbox } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getLocalNextMonth, getLocalNextWeek, getLocalTomorrow } from "./dates";

type CustomDatePrecision = "day" | "month";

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
  const [precision, setPrecision] = useState<CustomDatePrecision>("day");
  const [customDate, setCustomDate] = useState("");
  const [customTime, setCustomTime] = useState("");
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
    if (date !== null && isValidIsoMonth(date)) {
      setPrecision("month");
      setCustomDate(date);
      setCustomTime("");
    } else {
      setPrecision("day");
      setCustomDate(date ?? today);
      setCustomTime(time ?? "");
    }
    setOpen(true);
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

  async function handlePreset(nextDate: string | null) {
    setOpen(false);
    await onApply({ date: nextDate });
  }

  async function handleApplyCustomDate() {
    if (customDate.length === 0) {
      return;
    }
    setOpen(false);
    if (precision === "month") {
      await onApply({ date: customDate.slice(0, 7) });
      return;
    }
    await onApply({
      date: customDate,
      time: customTime.length > 0 ? customTime : null,
    });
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
              disabled={customDate.length === 0 || disabled}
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
