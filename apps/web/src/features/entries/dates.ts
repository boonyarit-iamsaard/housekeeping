import {
  addCalendarDays,
  addCalendarMonths,
  formatLocalCalendarDate,
  isValidIsoMonth,
} from "@housekeeping/domain/entry";

/**
 * Formats the browser's current local calendar date as `YYYY-MM-DD`.
 * Never uses `toISOString()`, which shifts the date across timezones.
 */
export function getLocalToday(): string {
  return formatLocalCalendarDate();
}

export function getLocalTomorrow(today = getLocalToday()): string {
  return addCalendarDays(today, 1);
}

export function getLocalNextWeek(today = getLocalToday()): string {
  return addCalendarDays(today, 7);
}

export function getLocalNextMonth(today = getLocalToday()): string {
  return addCalendarMonths(today, 1);
}

function formatIsoMonth(isoMonth: string, monthStyle: "short" | "long"): string {
  const year = Number(isoMonth.slice(0, 4));
  const month = Number(isoMonth.slice(5, 7));
  return new Intl.DateTimeFormat(undefined, { month: monthStyle, year: "numeric" }).format(
    new Date(year, month - 1, 1),
  );
}

export function formatDisplayDate(date: string): string {
  if (isValidIsoMonth(date)) {
    return formatIsoMonth(date, "short");
  }
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(
    new Date(year, month - 1, day),
  );
}

export function formatMonthHeading(isoMonth: string): string {
  return formatIsoMonth(isoMonth, "long");
}
