import { addCalendarDays, isValidIsoMonth } from "@housekeeping/domain/entry";

/**
 * Formats the browser's current local calendar date as `YYYY-MM-DD`.
 * Never uses `toISOString()`, which shifts the date across timezones.
 */
export function getLocalToday(): string {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getLocalTomorrow(today = getLocalToday()): string {
  return addCalendarDays(today, 1);
}

export function getLocalNextWeek(today = getLocalToday()): string {
  return addCalendarDays(today, 7);
}

export function getLocalNextMonth(today = getLocalToday()): string {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  if (month === 12) {
    return `${String(year + 1).padStart(4, "0")}-01`;
  }
  return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}`;
}

export function formatDisplayDate(date: string): string {
  if (isValidIsoMonth(date)) {
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    return new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" }).format(
      new Date(year, month - 1, 1),
    );
  }
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(
    new Date(year, month - 1, day),
  );
}

export function formatMonthHeading(isoMonth: string): string {
  const year = Number(isoMonth.slice(0, 4));
  const month = Number(isoMonth.slice(5, 7));
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
    new Date(year, month - 1, 1),
  );
}
