import { formatLocalCalendarDate } from "@housekeeping/domain/entry";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ChevronProps, DropdownProps } from "react-day-picker";
import { DayPicker, useDayPicker } from "react-day-picker";
import { cn } from "@/core/ui/cn";
import { toLocalDate } from "@/core/ui/local-date";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

const YEARS_EITHER_SIDE = 10;

const NAV_BUTTON_CLASS =
  "pointer-events-auto inline-flex size-(--cell) items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50";

function toMonthStart(year: number, month: "01" | "12"): Date {
  return toLocalDate(`${String(year).padStart(4, "0")}-${month}-01`);
}

function CalendarChevron({ orientation }: Readonly<ChevronProps>) {
  return orientation === "left" ? (
    <ChevronLeft className="size-4" />
  ) : (
    <ChevronRight className="size-4" />
  );
}

interface CalendarSelectProps extends Omit<DropdownProps, "onChange" | "onSelect"> {
  onSelect: (value: number) => void;
}

function CalendarSelect({
  options,
  value,
  disabled,
  "aria-label": ariaLabel,
  onSelect,
}: Readonly<CalendarSelectProps>) {
  const items =
    options?.map((option) => ({
      value: String(option.value),
      label: option.label,
    })) ?? [];

  return (
    <Select
      items={items}
      value={value === undefined ? undefined : String(value)}
      disabled={disabled}
      onValueChange={(nextValue) => {
        if (nextValue === null || nextValue === undefined) {
          return;
        }
        onSelect(Number(nextValue));
      }}
    >
      <SelectTrigger aria-label={ariaLabel} className="h-8 w-auto gap-1 px-2 text-sm font-medium">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options?.map((option) => (
          <SelectItem key={option.value} value={String(option.value)} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function CalendarMonthsDropdown(props: Readonly<DropdownProps>) {
  const { months, goToMonth } = useDayPicker();
  const current = months[0]?.date;

  return (
    <CalendarSelect
      {...props}
      onSelect={(month) => {
        if (current) {
          goToMonth(new Date(current.getFullYear(), month, 1));
        }
      }}
    />
  );
}

function CalendarYearsDropdown(props: Readonly<DropdownProps>) {
  const { months, goToMonth } = useDayPicker();
  const current = months[0]?.date;

  return (
    <CalendarSelect
      {...props}
      onSelect={(year) => {
        if (current) {
          goToMonth(new Date(year, current.getMonth(), 1));
        }
      }}
    />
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
  const selected = value.length > 0 ? toLocalDate(value) : undefined;
  const thisYear = toLocalDate(today).getFullYear();
  const chosenYear = selected?.getFullYear() ?? thisYear;

  return (
    <fieldset aria-label={label} className="min-w-0">
      <DayPicker
        mode="single"
        required
        autoFocus={autoFocus}
        selected={selected}
        onSelect={(date) => onSelect(formatLocalCalendarDate(date))}
        today={toLocalDate(today)}
        defaultMonth={selected ?? toLocalDate(today)}
        startMonth={toMonthStart(Math.min(thisYear - YEARS_EITHER_SIDE, chosenYear), "01")}
        endMonth={toMonthStart(Math.max(thisYear + YEARS_EITHER_SIDE, chosenYear), "12")}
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
          month_grid: "border-collapse",
          weekday: "h-8 text-center text-xs font-medium text-muted-foreground",
          day: "p-0 text-center",
          day_button:
            "inline-flex size-(--cell) items-center justify-center rounded-md border border-transparent text-sm hover:bg-muted",
          today: "[&>button]:border-primary [&>button]:font-semibold",
          selected:
            "[&>button]:bg-primary [&>button]:font-semibold [&>button]:text-primary-foreground [&>button:hover]:bg-primary/90",
        }}
        components={{
          Chevron: CalendarChevron,
          MonthsDropdown: CalendarMonthsDropdown,
          YearsDropdown: CalendarYearsDropdown,
        }}
      />
    </fieldset>
  );
}
