import { formatLocalCalendarDate } from "@housekeeping/domain/entry";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ChevronProps } from "react-day-picker";
import { DayPicker } from "react-day-picker";
import { cn } from "@/core/ui/cn";

const YEARS_EITHER_SIDE = 10;

const NAV_BUTTON_CLASS =
  "pointer-events-auto inline-flex size-(--cell) items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50";

/** Local noon, so no clock change can move the day. */
function toDate(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00`);
}

function toYearStart(year: number): Date {
  return toDate(`${String(year).padStart(4, "0")}-01-01`);
}

function CalendarChevron({ orientation }: Readonly<ChevronProps>) {
  return orientation === "left" ? (
    <ChevronLeft className="size-4" />
  ) : (
    <ChevronRight className="size-4" />
  );
}

export interface CalendarProps {
  label: string;
  /** `YYYY-MM-DD`, or empty for no choice. */
  value: string;
  today: string;
  /** Focuses the chosen day, or today, when the calendar appears. */
  autoFocus?: boolean;
  className?: string;
  onSelect: (isoDate: string) => void;
}

export function Calendar({
  label,
  value,
  today,
  autoFocus = false,
  className,
  onSelect,
}: Readonly<CalendarProps>) {
  const selected = value.length > 0 ? toDate(value) : undefined;
  const thisYear = toDate(today).getFullYear();
  const chosenYear = selected?.getFullYear() ?? thisYear;

  return (
    <div role="group" aria-label={label}>
      <DayPicker
        mode="single"
        required
        autoFocus={autoFocus}
        selected={selected}
        onSelect={(date) => onSelect(formatLocalCalendarDate(date))}
        today={toDate(today)}
        defaultMonth={selected ?? toDate(today)}
        startMonth={toYearStart(Math.min(thisYear - YEARS_EITHER_SIDE, chosenYear))}
        // `endMonth` includes its whole month, so the last year needs its December.
        endMonth={toDate(
          `${String(Math.max(thisYear + YEARS_EITHER_SIDE, chosenYear)).padStart(4, "0")}-12-01`,
        )}
        weekStartsOn={1}
        captionLayout="dropdown"
        className={cn("w-fit [--cell:--spacing(11)] md:[--cell:--spacing(10)]", className)}
        classNames={{
          months: "relative",
          // Covers the caption row, so only its buttons take presses.
          nav: "pointer-events-none absolute inset-x-0 top-0 flex justify-between",
          button_previous: NAV_BUTTON_CLASS,
          button_next: NAV_BUTTON_CLASS,
          month_caption: "flex h-(--cell) items-center justify-center",
          dropdowns: "flex gap-1",
          dropdown:
            "h-8 rounded-md border border-input bg-background px-1 text-base font-medium md:text-sm",
          // The select already shows the choice.
          caption_label: "hidden",
          month_grid: "border-collapse",
          weekday: "h-8 text-center text-xs font-medium text-muted-foreground",
          day: "p-0 text-center",
          day_button:
            "inline-flex size-(--cell) items-center justify-center rounded-md border border-transparent text-sm hover:bg-muted",
          today: "[&>button]:border-primary [&>button]:font-semibold",
          selected:
            "[&>button]:bg-primary [&>button]:font-semibold [&>button]:text-primary-foreground [&>button:hover]:bg-primary/90",
        }}
        components={{ Chevron: CalendarChevron }}
      />
    </div>
  );
}
