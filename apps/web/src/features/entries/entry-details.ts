import { isValidIsoMonth } from "@housekeeping/domain/entry";
import type { Entry } from "@/core/api/generated/types.gen";

export interface FormattedLateness {
  text: string;
  accessibleText: string;
  isStale: boolean;
}

export function formatLateness(
  entry: Pick<Entry, "isStale" | "daysOverdue">,
): FormattedLateness | null {
  const days = entry.daysOverdue;
  if (entry.isStale) {
    const safeDays = days ?? 0;
    const unit = safeDays === 1 ? "day" : "days";
    return {
      text: `Stale (${safeDays}d)`,
      accessibleText: `Stale, ${safeDays} ${unit} overdue`,
      isStale: true,
    };
  }
  if (days !== null && days > 0) {
    const unit = days === 1 ? "day" : "days";
    return {
      text: `${days}d overdue`,
      accessibleText: `${days} ${unit} overdue`,
      isStale: false,
    };
  }
  return null;
}

export type EntryDetailKind =
  | "lateness"
  | "deadline"
  | "date"
  | "time"
  | "status"
  | "area"
  | "tags";

export interface EntryDetailsOmissions {
  /** Omit Status when the current view already states it (e.g. Waiting, Someday). */
  omitStatus?: boolean;
  /** Omit a month-precision Date matching this `YYYY-MM` (e.g. under its own month in Future Log). */
  omitMonthDate?: string;
}

/**
 * Ordered detail items for the shared single-line details bar:
 * lateness, Deadline, Date, Time, Status, Area, Tags.
 */
export function buildEntryDetailKinds(
  entry: Pick<Entry, "isStale" | "daysOverdue" | "deadline" | "date" | "time" | "status" | "tags">,
  options: Readonly<EntryDetailsOmissions> = {},
): EntryDetailKind[] {
  const kinds: EntryDetailKind[] = [];

  if (formatLateness(entry) !== null) {
    kinds.push("lateness");
  }
  if (entry.deadline !== null) {
    kinds.push("deadline");
  }
  if (entry.date !== null) {
    const isRedundantMonth =
      options.omitMonthDate !== undefined &&
      isValidIsoMonth(entry.date) &&
      entry.date === options.omitMonthDate;
    if (!isRedundantMonth) {
      kinds.push("date");
    }
  }
  if (entry.time !== null) {
    kinds.push("time");
  }
  if (entry.status !== "open" && !options.omitStatus) {
    kinds.push("status");
  }
  kinds.push("area");
  if (entry.tags.length > 0) {
    kinds.push("tags");
  }

  return kinds;
}
