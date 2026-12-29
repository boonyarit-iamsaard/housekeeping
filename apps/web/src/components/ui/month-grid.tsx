import { addCalendarMonths } from "@housekeeping/domain/entry";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/core/ui/cn";
import { toLocalDate } from "@/core/ui/local-date";
import { Button } from "./button";

const MONTHS_PER_YEAR = 12;

const ARROW_STEPS: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -3,
  ArrowDown: 3,
};

function formatMonth(isoMonth: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, options).format(toLocalDate(`${isoMonth}-01`));
}

export interface MonthGridProps {
  label: string;
  /** `YYYY-MM`, or empty for no choice. */
  value: string;
  today: string;
  /** Focuses the chosen month, or the current one, when the grid appears. */
  autoFocus?: boolean;
  className?: string;
  onSelect: (isoMonth: string) => void;
}

export function MonthGrid({
  label,
  value,
  today,
  autoFocus = false,
  className,
  onSelect,
}: Readonly<MonthGridProps>) {
  const thisMonth = today.slice(0, 7);
  // The one month Tab reaches; its year is the year on screen.
  const [activeMonth, setActiveMonth] = useState(value.length > 0 ? value : thisMonth);
  const year = activeMonth.slice(0, 4);
  const months = Array.from({ length: MONTHS_PER_YEAR }, (_, index) =>
    addCalendarMonths(`${year}-01`, index),
  );

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const step = ARROW_STEPS[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    const nextMonth = addCalendarMonths(activeMonth, step);
    const grid = event.currentTarget.parentElement;
    flushSync(() => setActiveMonth(nextMonth));
    grid?.querySelector<HTMLButtonElement>(`[data-month="${nextMonth}"]`)?.focus();
  }

  return (
    <fieldset aria-label={label} className={cn("min-w-0", className)}>
      <div className="flex h-11 items-center justify-between md:h-10">
        <Button
          type="button"
          variant="ghost"
          aria-label="Previous year"
          className="size-11 p-0 text-muted-foreground md:size-10"
          onClick={() => setActiveMonth((prev) => addCalendarMonths(prev, -MONTHS_PER_YEAR))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <span aria-live="polite" className="text-sm font-medium">
          {year}
        </span>
        <Button
          type="button"
          variant="ghost"
          aria-label="Next year"
          className="size-11 p-0 text-muted-foreground md:size-10"
          onClick={() => setActiveMonth((prev) => addCalendarMonths(prev, MONTHS_PER_YEAR))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <fieldset aria-label={`Months of ${year}`} className="mt-1 grid min-w-0 grid-cols-3 gap-1">
        {months.map((month) => (
          <Button
            key={month}
            type="button"
            variant={month === value ? "default" : "ghost"}
            data-month={month}
            aria-label={formatMonth(month, { month: "long", year: "numeric" })}
            aria-pressed={month === value}
            aria-current={month === thisMonth ? "date" : undefined}
            tabIndex={month === activeMonth ? 0 : -1}
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- opening a picker moves focus into it.
            autoFocus={autoFocus && month === activeMonth}
            className={cn(
              "h-11 border border-transparent px-2 font-normal md:h-10",
              month === thisMonth && "border-primary font-semibold",
              month === value && "font-semibold",
            )}
            onFocus={() => setActiveMonth(month)}
            onKeyDown={handleKeyDown}
            onClick={() => onSelect(month)}
          >
            {formatMonth(month, { month: "short" })}
          </Button>
        ))}
      </fieldset>
    </fieldset>
  );
}
