import {
  addCalendarDays,
  addCalendarMonths,
  isClosedEntryStatus,
  isValidIsoDate,
  isValidIsoMonth,
} from "./entry.ts";
import type { EntryStatus, EntryType } from "./entry.ts";

export const CALENDAR_MAX_RANGE_DAYS = 42;

export interface CalendarEntryInput {
  id: string;
  type: EntryType;
  status: EntryStatus;
  date: string | null;
  time: string | null;
  deadline: string | null;
  createdAt: string;
}

export interface CalendarDayAppearance<T extends CalendarEntryInput> {
  entry: T;
  day: string;
  kind: "fixed" | "planned";
  isDeadline: boolean;
  isDate: boolean;
}

export interface CalendarDayBucket<T extends CalendarEntryInput> {
  fixed: CalendarDayAppearance<T>[];
  planned: CalendarDayAppearance<T>[];
}

export interface CalendarEntryAppearances<T extends CalendarEntryInput> {
  days: CalendarDayAppearance<T>[];
  month: string | null;
}

export interface OrganizedCalendarEntries<T extends CalendarEntryInput> {
  byDay: Map<string, CalendarDayBucket<T>>;
  byMonth: Map<string, T[]>;
}

function getIsoWeekdayOffset(isoDate: string): number {
  if (!isValidIsoDate(isoDate)) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const day = Number(isoDate.slice(8, 10));
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (utcDay + 6) % 7;
}

export function startOfCalendarWeek(isoDate: string): string {
  return addCalendarDays(isoDate, -getIsoWeekdayOffset(isoDate));
}

export function getCalendarWeekDays(isoDate: string): string[] {
  const start = startOfCalendarWeek(isoDate);
  return Array.from({ length: 7 }, (_, index) => addCalendarDays(start, index));
}

export function getCalendarMonthGridDays(isoMonthOrDate: string): string[] {
  const month = isoMonthOrDate.slice(0, 7);
  if (!isValidIsoMonth(month)) {
    throw new Error(`Invalid ISO month or date: ${isoMonthOrDate}`);
  }
  const start = startOfCalendarWeek(`${month}-01`);
  const nextMonthStart = `${addCalendarMonths(month, 1)}-01`;
  const days: string[] = [];
  for (
    let cursor = start;
    cursor < nextMonthStart || days.length % 7 !== 0;
    cursor = addCalendarDays(cursor, 1)
  ) {
    days.push(cursor);
  }
  return days;
}

export function getCalendarRangeMonths(start: string, end: string): string[] {
  if (!isValidIsoDate(start) || !isValidIsoDate(end) || end < start) {
    throw new Error(`Invalid calendar date range: ${start}..${end}`);
  }
  const startMonth = start.slice(0, 7);
  const endMonth = end.slice(0, 7);
  const months: string[] = [];
  for (let cursor = startMonth; cursor <= endMonth; cursor = addCalendarMonths(cursor, 1)) {
    months.push(cursor);
  }
  return months;
}

export function isFixedOnCalendarDay(
  entry: Pick<CalendarEntryInput, "deadline" | "type" | "time">,
  day: string,
): boolean {
  return entry.deadline === day || entry.type === "event" || entry.time !== null;
}

function buildDateAppearance<T extends CalendarEntryInput>(
  entry: T,
  day: string,
): CalendarDayAppearance<T> {
  return {
    entry,
    day,
    kind: isFixedOnCalendarDay(entry, day) ? "fixed" : "planned",
    isDeadline: entry.deadline === day,
    isDate: true,
  };
}

function buildDeadlineAppearance<T extends CalendarEntryInput>(
  entry: T,
  day: string,
): CalendarDayAppearance<T> {
  return {
    entry,
    day,
    kind: "fixed",
    isDeadline: true,
    isDate: false,
  };
}

export function getCalendarEntryAppearances<T extends CalendarEntryInput>(
  entry: T,
): CalendarEntryAppearances<T> {
  if (entry.status === "someday") {
    return { days: [], month: null };
  }

  const hasDayDate = entry.date !== null && isValidIsoDate(entry.date);
  const hasMonthDate = entry.date !== null && isValidIsoMonth(entry.date);
  const hasDeadline = entry.deadline !== null && isValidIsoDate(entry.deadline);

  if (isClosedEntryStatus(entry.status)) {
    if (hasMonthDate && entry.date !== null) {
      return { days: [], month: entry.date };
    }
    if (hasDayDate && entry.date !== null) {
      return { days: [buildDateAppearance(entry, entry.date)], month: null };
    }
    if (hasDeadline && entry.deadline !== null) {
      return { days: [buildDeadlineAppearance(entry, entry.deadline)], month: null };
    }
    return { days: [], month: null };
  }

  const month = hasMonthDate ? entry.date : null;
  const days: CalendarDayAppearance<T>[] = [];

  if (hasDayDate && entry.date !== null) {
    days.push(buildDateAppearance(entry, entry.date));
  }

  if (hasDeadline && entry.deadline !== null && entry.deadline !== entry.date) {
    days.push(buildDeadlineAppearance(entry, entry.deadline));
  }

  return { days, month };
}

function compareByCreatedAtAndId(a: CalendarEntryInput, b: CalendarEntryInput): number {
  const createdDiff = a.createdAt.localeCompare(b.createdAt);
  if (createdDiff !== 0) {
    return createdDiff;
  }
  return a.id.localeCompare(b.id);
}

function compareFixedAppearances<T extends CalendarEntryInput>(
  a: CalendarDayAppearance<T>,
  b: CalendarDayAppearance<T>,
): number {
  if (a.isDeadline !== b.isDeadline) {
    return a.isDeadline ? -1 : 1;
  }
  if (a.isDeadline && b.isDeadline) {
    return compareByCreatedAtAndId(a.entry, b.entry);
  }
  const aTimed = a.entry.time !== null;
  const bTimed = b.entry.time !== null;
  if (aTimed !== bTimed) {
    return aTimed ? -1 : 1;
  }
  if (a.entry.time !== null && b.entry.time !== null) {
    const timeDiff = a.entry.time.localeCompare(b.entry.time);
    if (timeDiff !== 0) {
      return timeDiff;
    }
  }
  return compareByCreatedAtAndId(a.entry, b.entry);
}

export function organizeCalendarEntries<T extends CalendarEntryInput>(
  entries: readonly T[],
  options: Readonly<{ days: readonly string[]; months: readonly string[] }>,
): OrganizedCalendarEntries<T> {
  const byDay = new Map<string, CalendarDayBucket<T>>();
  for (const day of options.days) {
    byDay.set(day, { fixed: [], planned: [] });
  }

  const byMonth = new Map<string, T[]>();
  for (const month of options.months) {
    byMonth.set(month, []);
  }

  for (const entry of entries) {
    const { days, month } = getCalendarEntryAppearances(entry);
    if (month !== null) {
      byMonth.get(month)?.push(entry);
    }
    for (const appearance of days) {
      const bucket = byDay.get(appearance.day);
      if (bucket === undefined) {
        continue;
      }
      if (appearance.kind === "fixed") {
        bucket.fixed.push(appearance);
      } else {
        bucket.planned.push(appearance);
      }
    }
  }

  for (const bucket of byDay.values()) {
    bucket.fixed.sort(compareFixedAppearances);
    bucket.planned.sort((a, b) => compareByCreatedAtAndId(a.entry, b.entry));
  }

  for (const list of byMonth.values()) {
    list.sort(compareByCreatedAtAndId);
  }

  return { byDay, byMonth };
}

/** Judged on the entry's own Date: a Fixed entry stays put, while a month list never fixes one. */
export function canDragCalendarEntry(
  entry: Pick<CalendarEntryInput, "status" | "type" | "date" | "time" | "deadline">,
): boolean {
  if ((entry.status !== "open" && entry.status !== "waiting") || entry.date === null) {
    return false;
  }
  return isValidIsoMonth(entry.date) || !isFixedOnCalendarDay(entry, entry.date);
}

/** `target` is a day (`YYYY-MM-DD`) or a month's "Any day" list (`YYYY-MM`). */
export function canDropCalendarEntry({
  entry,
  target,
  today,
}: Readonly<{
  entry: Parameters<typeof canDragCalendarEntry>[0];
  target: string;
  today: string;
}>): boolean {
  if (!canDragCalendarEntry(entry) || target === entry.date) {
    return false;
  }
  return isValidIsoMonth(target)
    ? target >= today.slice(0, 7)
    : isValidIsoDate(target) && target >= today;
}
