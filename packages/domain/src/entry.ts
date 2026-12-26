export const ENTRY_TYPES = ["task", "event", "note"] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export const ENTRY_STATUSES = ["open", "waiting", "someday", "done", "dropped"] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export const DATE_PRECISIONS = ["day", "month"] as const;
export type DatePrecision = (typeof DATE_PRECISIONS)[number];

export const STALE_DAYS_THRESHOLD = 7;
export const FUTURE_LOG_HORIZON_MONTHS = 12;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH_PATTERN = /^(\d{4})-(\d{2})$/;
const WALL_TIME_PATTERN = /^(\d{2}):(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isClosedEntryStatus(status: EntryStatus): boolean {
  return status === "done" || status === "dropped";
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toUtcDayNumber(isoDate: string): number {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (match === null) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

function formatUtcDate(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidIsoMonth(value: string): boolean {
  const match = ISO_MONTH_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) {
    return false;
  }
  return day >= 1 && day <= daysInMonth(year, month);
}

export function isValidWallTime(value: string): boolean {
  const match = WALL_TIME_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

export interface ParsedEntryDate {
  dateValue: string;
  datePrecision: DatePrecision;
}

export function parseEntryDate(value: string): ParsedEntryDate | null {
  if (isValidIsoDate(value)) {
    return { dateValue: value, datePrecision: "day" };
  }
  if (isValidIsoMonth(value)) {
    return { dateValue: `${value}-01`, datePrecision: "month" };
  }
  return null;
}

export function formatEntryDate(
  dateValue: string | null,
  datePrecision: DatePrecision | null,
): string | null {
  if (dateValue === null || datePrecision === null) {
    return null;
  }
  if (datePrecision === "month") {
    return dateValue.slice(0, 7);
  }
  return dateValue;
}

export function endOfMonth(isoMonthOrDate: string): string {
  const monthPart = isoMonthOrDate.slice(0, 7);
  if (!isValidIsoMonth(monthPart)) {
    throw new Error(`Invalid ISO month or date: ${isoMonthOrDate}`);
  }
  const year = Number(monthPart.slice(0, 4));
  const month = Number(monthPart.slice(5, 7));
  const lastDay = daysInMonth(year, month);
  return `${monthPart}-${String(lastDay).padStart(2, "0")}`;
}

export function addCalendarDays(isoDate: string, days: number): string {
  const baseMs = toUtcDayNumber(isoDate) * MS_PER_DAY;
  return formatUtcDate(new Date(baseMs + days * MS_PER_DAY));
}

export function addCalendarMonths(isoMonthOrDate: string, months: number): string {
  const monthPart = isoMonthOrDate.slice(0, 7);
  if (!isValidIsoMonth(monthPart)) {
    throw new Error(`Invalid ISO month or date: ${isoMonthOrDate}`);
  }
  const year = Number(monthPart.slice(0, 4));
  const monthIndex = Number(monthPart.slice(5, 7)) - 1;
  const totalMonths = year * 12 + monthIndex + months;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}`;
}

export interface FutureLogMonthsInput {
  today: string;
  entryDates: readonly (string | null)[];
  horizonMonths?: number;
}

export function buildFutureLogMonths({
  today,
  entryDates,
  horizonMonths = FUTURE_LOG_HORIZON_MONTHS,
}: Readonly<FutureLogMonthsInput>): string[] {
  const currentMonth = today.slice(0, 7);
  if (!isValidIsoMonth(currentMonth)) {
    throw new Error(`Invalid ISO month or date: ${today}`);
  }
  const months = new Set<string>();
  for (let offset = 0; offset <= horizonMonths; offset += 1) {
    months.add(addCalendarMonths(currentMonth, offset));
  }
  for (const date of entryDates) {
    if (date === null) {
      continue;
    }
    const month = date.slice(0, 7);
    if (isValidIsoMonth(month) && month >= currentMonth) {
      months.add(month);
    }
  }
  return [...months].sort();
}

export function diffCalendarDays(laterIsoDate: string, earlierIsoDate: string): number {
  return toUtcDayNumber(laterIsoDate) - toUtcDayNumber(earlierIsoDate);
}

export interface OverdueInput {
  type: EntryType;
  status: EntryStatus;
  date: string | null;
  today: string;
}

export interface OverdueSignals {
  daysOverdue: number | null;
  isStale: boolean;
}

export function computeOverdueSignals({
  type,
  status,
  date,
  today,
}: Readonly<OverdueInput>): OverdueSignals {
  if (type === "note" || status !== "open" || date === null) {
    return { daysOverdue: null, isStale: false };
  }
  const effectiveDate = ISO_MONTH_PATTERN.test(date) ? endOfMonth(date) : date;
  const daysOverdue = Math.max(0, diffCalendarDays(today, effectiveDate));
  return {
    daysOverdue,
    isStale: daysOverdue > STALE_DAYS_THRESHOLD,
  };
}
