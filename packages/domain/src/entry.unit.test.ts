import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  addCalendarMonths,
  buildFutureLogMonths,
  computeOverdueSignals,
  diffCalendarDays,
  endOfMonth,
  formatEntryDate,
  FUTURE_LOG_HORIZON_MONTHS,
  isClosedEntryStatus,
  isValidIsoDate,
  isValidIsoMonth,
  isValidWallTime,
  parseEntryDate,
  STALE_DAYS_THRESHOLD,
} from "./entry.ts";

describe("calendar date helpers", () => {
  it("validates ISO dates including leap years and month lengths", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2025-02-29")).toBe(false);
    expect(isValidIsoDate("2025-04-30")).toBe(true);
    expect(isValidIsoDate("2025-04-31")).toBe(false);
    expect(isValidIsoDate("2025-13-01")).toBe(false);
    expect(isValidIsoDate("2025-00-10")).toBe(false);
    expect(isValidIsoDate("2025-1-1")).toBe(false);
    expect(isValidIsoDate("2025-01")).toBe(false);
  });

  it("validates ISO months", () => {
    expect(isValidIsoMonth("2025-01")).toBe(true);
    expect(isValidIsoMonth("2025-12")).toBe(true);
    expect(isValidIsoMonth("2025-00")).toBe(false);
    expect(isValidIsoMonth("2025-13")).toBe(false);
    expect(isValidIsoMonth("2025-01-01")).toBe(false);
  });

  it("validates wall-clock times", () => {
    expect(isValidWallTime("00:00")).toBe(true);
    expect(isValidWallTime("09:30")).toBe(true);
    expect(isValidWallTime("23:59")).toBe(true);
    expect(isValidWallTime("24:00")).toBe(false);
    expect(isValidWallTime("12:60")).toBe(false);
    expect(isValidWallTime("9:30")).toBe(false);
    expect(isValidWallTime("09:30:00")).toBe(false);
  });

  it("parses and formats day- and month-precision entry dates", () => {
    expect(parseEntryDate("2026-03-15")).toEqual({
      dateValue: "2026-03-15",
      datePrecision: "day",
    });
    expect(parseEntryDate("2026-03")).toEqual({
      dateValue: "2026-03-01",
      datePrecision: "month",
    });
    expect(parseEntryDate("2026-02-30")).toBeNull();
    expect(parseEntryDate("2026-13")).toBeNull();

    expect(formatEntryDate("2026-03-15", "day")).toBe("2026-03-15");
    expect(formatEntryDate("2026-03-01", "month")).toBe("2026-03");
    expect(formatEntryDate(null, null)).toBeNull();
  });

  it("computes endOfMonth across leap-year, 30-day, and 31-day months", () => {
    expect(endOfMonth("2024-02")).toBe("2024-02-29");
    expect(endOfMonth("2024-02-01")).toBe("2024-02-29");
    expect(endOfMonth("2025-02")).toBe("2025-02-28");
    expect(endOfMonth("2025-04")).toBe("2025-04-30");
    expect(endOfMonth("2025-12")).toBe("2025-12-31");
  });

  it("adds and diffs calendar days across month and year boundaries", () => {
    expect(addCalendarDays("2025-12-30", 3)).toBe("2026-01-02");
    expect(addCalendarDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addCalendarDays("2025-02-28", 1)).toBe("2025-03-01");
    expect(diffCalendarDays("2026-01-02", "2025-12-30")).toBe(3);
    expect(diffCalendarDays("2025-12-30", "2026-01-02")).toBe(-3);
  });

  it("identifies closed entry statuses", () => {
    expect(isClosedEntryStatus("done")).toBe(true);
    expect(isClosedEntryStatus("dropped")).toBe(true);
    expect(isClosedEntryStatus("open")).toBe(false);
    expect(isClosedEntryStatus("waiting")).toBe(false);
    expect(isClosedEntryStatus("someday")).toBe(false);
  });

  it("adds calendar months across year boundaries and accepts ISO dates", () => {
    expect(addCalendarMonths("2026-12", 1)).toBe("2027-01");
    expect(addCalendarMonths("2026-04", 12)).toBe("2027-04");
    expect(addCalendarMonths("2026-01", -1)).toBe("2025-12");
    expect(addCalendarMonths("2026-04-15", 2)).toBe("2026-06");
    expect(addCalendarMonths("2026-04-15", 0)).toBe("2026-04");
  });

  it("builds future log months for current month + 12 months plus later entry months", () => {
    expect(FUTURE_LOG_HORIZON_MONTHS).toBe(12);

    const months = buildFutureLogMonths({
      today: "2026-04-15",
      entryDates: [
        null,
        "2026-03-31",
        "2026-03",
        "2026-04-01",
        "2026-05",
        "2028-06",
        "2028-06-15",
        "2029-02-01",
      ],
    });

    expect(months).toEqual([
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
      "2027-04",
      "2028-06",
      "2029-02",
    ]);

    expect(buildFutureLogMonths({ today: "2026-04-15", entryDates: [], horizonMonths: 2 })).toEqual(
      ["2026-04", "2026-05", "2026-06"],
    );
  });
});

describe("computeOverdueSignals", () => {
  it("exposes stale threshold of 7 days", () => {
    expect(STALE_DAYS_THRESHOLD).toBe(7);
  });

  it("returns null daysOverdue and false isStale for notes, undated, and non-open entries", () => {
    expect(
      computeOverdueSignals({
        type: "note",
        status: "open",
        date: "2025-01-01",
        today: "2025-02-01",
      }),
    ).toEqual({ daysOverdue: null, isStale: false });

    expect(
      computeOverdueSignals({ type: "task", status: "open", date: null, today: "2025-02-01" }),
    ).toEqual({ daysOverdue: null, isStale: false });

    for (const status of ["waiting", "someday", "done", "dropped"] as const) {
      expect(
        computeOverdueSignals({ type: "task", status, date: "2025-01-01", today: "2025-02-01" }),
      ).toEqual({ daysOverdue: null, isStale: false });
      expect(
        computeOverdueSignals({ type: "event", status, date: "2025-01-01", today: "2025-02-01" }),
      ).toEqual({ daysOverdue: null, isStale: false });
    }
  });

  it("computes daysOverdue and stale threshold for day-precision open tasks and events", () => {
    // Future date
    expect(
      computeOverdueSignals({
        type: "task",
        status: "open",
        date: "2026-03-10",
        today: "2026-03-05",
      }),
    ).toEqual({ daysOverdue: 0, isStale: false });

    // Scheduled today
    expect(
      computeOverdueSignals({
        type: "task",
        status: "open",
        date: "2026-03-05",
        today: "2026-03-05",
      }),
    ).toEqual({ daysOverdue: 0, isStale: false });

    // 1 day overdue
    expect(
      computeOverdueSignals({
        type: "event",
        status: "open",
        date: "2026-03-04",
        today: "2026-03-05",
      }),
    ).toEqual({ daysOverdue: 1, isStale: false });

    // 7 days overdue is NOT stale (> 7 required)
    expect(
      computeOverdueSignals({
        type: "task",
        status: "open",
        date: "2026-03-01",
        today: "2026-03-08",
      }),
    ).toEqual({ daysOverdue: 7, isStale: false });

    // 8 days overdue IS stale
    expect(
      computeOverdueSignals({
        type: "task",
        status: "open",
        date: "2026-03-01",
        today: "2026-03-09",
      }),
    ).toEqual({ daysOverdue: 8, isStale: true });

    // Event also becomes stale > 7 days overdue
    expect(
      computeOverdueSignals({
        type: "event",
        status: "open",
        date: "2026-03-01",
        today: "2026-03-09",
      }),
    ).toEqual({ daysOverdue: 8, isStale: true });
  });

  it("computes daysOverdue from end of month for month-precision dates", () => {
    // During target month -> 0 days overdue
    expect(
      computeOverdueSignals({ type: "task", status: "open", date: "2024-02", today: "2024-02-29" }),
    ).toEqual({ daysOverdue: 0, isStale: false });

    // Leap year: day after Feb 29 is 1 day overdue
    expect(
      computeOverdueSignals({ type: "task", status: "open", date: "2024-02", today: "2024-03-01" }),
    ).toEqual({ daysOverdue: 1, isStale: false });

    // Non-leap year: day after Feb 28 is 1 day overdue
    expect(
      computeOverdueSignals({ type: "task", status: "open", date: "2025-02", today: "2025-03-01" }),
    ).toEqual({ daysOverdue: 1, isStale: false });

    // Non-leap year: 7 vs 8 days after Feb 28
    expect(
      computeOverdueSignals({ type: "task", status: "open", date: "2025-02", today: "2025-03-07" }),
    ).toEqual({ daysOverdue: 7, isStale: false });
    expect(
      computeOverdueSignals({ type: "task", status: "open", date: "2025-02", today: "2025-03-08" }),
    ).toEqual({ daysOverdue: 8, isStale: true });

    // Year boundary: 2025-12 ends 2025-12-31
    expect(
      computeOverdueSignals({
        type: "event",
        status: "open",
        date: "2025-12",
        today: "2026-01-07",
      }),
    ).toEqual({ daysOverdue: 7, isStale: false });
    expect(
      computeOverdueSignals({
        type: "event",
        status: "open",
        date: "2025-12",
        today: "2026-01-08",
      }),
    ).toEqual({ daysOverdue: 8, isStale: true });
  });
});
