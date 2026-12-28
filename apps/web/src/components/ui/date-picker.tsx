import type { DatePrecision } from "@housekeeping/domain/entry";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { cn } from "@/core/ui/cn";
import { toLocalDate } from "@/core/ui/local-date";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { MonthGrid } from "./month-grid";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

function formatValue(value: string, precision: DatePrecision): string {
  return precision === "day"
    ? new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(toLocalDate(value))
    : new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
        toLocalDate(`${value}-01`),
      );
}

export interface DatePickerProps {
  id?: string;
  label: string;
  /** Whether the value is a day (`YYYY-MM-DD`) or a whole month (`YYYY-MM`). */
  precision: DatePrecision;
  /** Empty for no choice. */
  value: string;
  today: string;
  disabled?: boolean;
  onSelect: (value: string) => void;
}

/** A field that opens a calendar or a month grid. Picking closes it and never clears the value. */
export function DatePicker({
  id,
  label,
  precision,
  value,
  today,
  disabled = false,
  onSelect,
}: Readonly<DatePickerProps>) {
  const [open, setOpen] = useState(false);
  const prompt = precision === "day" ? "Choose a date" : "Choose a month";
  const text = value.length > 0 ? formatValue(value, precision) : prompt;
  const Picker = precision === "day" ? Calendar : MonthGrid;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={`${label}: ${text}`}
            className={cn(
              "w-full min-w-0 justify-start px-3 text-base font-normal md:text-sm",
              value.length === 0 && "text-muted-foreground",
            )}
          />
        }
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{text}</span>
      </PopoverTrigger>
      {/* The picker focuses its own chosen day or month. */}
      <PopoverContent aria-label={prompt} initialFocus={false} className="p-2">
        <Picker
          autoFocus
          label={label}
          value={value}
          today={today}
          onSelect={(next) => {
            onSelect(next);
            setOpen(false);
          }}
          className={precision === "month" ? "w-72" : undefined}
        />
      </PopoverContent>
    </Popover>
  );
}
