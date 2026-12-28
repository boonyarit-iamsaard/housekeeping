import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  addCalendarMonths,
  applyEntryMergePatch,
  buildFutureLogMonths,
  computeOverdueSignals,
  DEADLINE_LOOKAHEAD_DAYS,
  diffCalendarDays,
  endOfMonth,
  formatEntryDate,
  formatLocalCalendarDate,
  FUTURE_LOG_HORIZON_MONTHS,
  getTodayFolder,
  isClosedEntryStatus,
  isDeadlineUrgent,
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

  it("formats local calendar dates with zero-padding", () => {
    expect(formatLocalCalendarDate(new Date(2026, 0, 5, 23, 59, 59))).toBe("2026-01-05");
    expect(formatLocalCalendarDate(new Date(2026, 11, 31, 0, 0, 0))).toBe("2026-12-31");
    expect(isValidIsoDate(formatLocalCalendarDate())).toBe(true);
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

describe("isDeadlineUrgent", () => {
  it("exposes a 7-day deadline lookahead window", () => {
    expect(DEADLINE_LOOKAHEAD_DAYS).toBe(7);
  });

  it("flags open and waiting entries with deadlines past due or within 7 days", () => {
    const today = "2026-04-15";

    for (const status of ["open", "waiting"] as const) {
      expect(isDeadlineUrgent({ status, deadline: "2026-04-10", today })).toBe(true);
      expect(isDeadlineUrgent({ status, deadline: "2026-04-15", today })).toBe(true);
      expect(isDeadlineUrgent({ status, deadline: "2026-04-22", today })).toBe(true);
      expect(isDeadlineUrgent({ status, deadline: "2026-04-23", today })).toBe(false);
    }
  });

  it("returns false for someday, done, dropped, and null deadlines", () => {
    const today = "2026-04-15";

    for (const status of ["someday", "done", "dropped"] as const) {
      expect(isDeadlineUrgent({ status, deadline: "2026-04-10", today })).toBe(false);
      expect(isDeadlineUrgent({ status, deadline: "2026-04-15", today })).toBe(false);
      expect(isDeadlineUrgent({ status, deadline: "2026-04-18", today })).toBe(false);
    }

    for (const status of ["open", "waiting", "someday", "done", "dropped"] as const) {
      expect(isDeadlineUrgent({ status, deadline: null, today })).toBe(false);
    }
  });
});

describe("applyEntryMergePatch", () => {
  const now = new Date("2026-04-15T10:00:00.000Z");
  const priorClosedAt = new Date("2026-04-10T08:00:00.000Z");

  it("preserves existing fields when patch omits date, time, and status", () => {
    const current = {
      status: "open" as const,
      dateValue: "2026-04-20",
      datePrecision: "day" as const,
      time: "09:30",
      closedAt: null,
    };

    const result = applyEntryMergePatch({ current, patch: {}, now });
    expect(result).toEqual({ ok: true, value: current });
  });

  it("auto-clears time when switching from day precision to month precision or clearing date", () => {
    const current = {
      status: "open" as const,
      dateValue: "2026-05-10",
      datePrecision: "day" as const,
      time: "14:30",
      closedAt: null,
    };

    expect(applyEntryMergePatch({ current, patch: { date: "2026-05" }, now })).toEqual({
      ok: true,
      value: {
        status: "open",
        dateValue: "2026-05-01",
        datePrecision: "month",
        time: null,
        closedAt: null,
      },
    });

    expect(applyEntryMergePatch({ current, patch: { date: null }, now })).toEqual({
      ok: true,
      value: {
        status: "open",
        dateValue: null,
        datePrecision: null,
        time: null,
        closedAt: null,
      },
    });
  });

  it("rejects explicit non-null time without a day-precision date", () => {
    const dayEntry = {
      status: "open" as const,
      dateValue: "2026-05-10",
      datePrecision: "day" as const,
      time: "14:30",
      closedAt: null,
    };
    const monthEntry = {
      status: "open" as const,
      dateValue: "2026-05-01",
      datePrecision: "month" as const,
      time: null,
      closedAt: null,
    };
    const undatedEntry = {
      status: "open" as const,
      dateValue: null,
      datePrecision: null,
      time: null,
      closedAt: null,
    };

    expect(
      applyEntryMergePatch({ current: dayEntry, patch: { date: "2026-05", time: "14:30" }, now }),
    ).toEqual({ ok: false, error: { code: "invalid-time-date" } });

    expect(
      applyEntryMergePatch({ current: dayEntry, patch: { date: null, time: "14:30" }, now }),
    ).toEqual({ ok: false, error: { code: "invalid-time-date" } });

    expect(applyEntryMergePatch({ current: monthEntry, patch: { time: "09:00" }, now })).toEqual({
      ok: false,
      error: { code: "invalid-time-date" },
    });

    expect(applyEntryMergePatch({ current: undatedEntry, patch: { time: "09:00" }, now })).toEqual({
      ok: false,
      error: { code: "invalid-time-date" },
    });
  });

  it("allows explicit null time on month or cleared dates and paired day date with time", () => {
    const current = {
      status: "open" as const,
      dateValue: "2026-05-10",
      datePrecision: "day" as const,
      time: "14:30",
      closedAt: null,
    };

    expect(applyEntryMergePatch({ current, patch: { date: "2026-05", time: null }, now })).toEqual({
      ok: true,
      value: {
        status: "open",
        dateValue: "2026-05-01",
        datePrecision: "month",
        time: null,
        closedAt: null,
      },
    });

    expect(applyEntryMergePatch({ current, patch: { date: null, time: null }, now })).toEqual({
      ok: true,
      value: {
        status: "open",
        dateValue: null,
        datePrecision: null,
        time: null,
        closedAt: null,
      },
    });

    const undated = {
      status: "open" as const,
      dateValue: null,
      datePrecision: null,
      time: null,
      closedAt: null,
    };
    expect(
      applyEntryMergePatch({ current: undated, patch: { date: "2026-05-12", time: "08:15" }, now }),
    ).toEqual({
      ok: true,
      value: {
        status: "open",
        dateValue: "2026-05-12",
        datePrecision: "day",
        time: "08:15",
        closedAt: null,
      },
    });
  });

  it("manages closedAt transitions across open, waiting, someday, done, and dropped", () => {
    const base = {
      dateValue: "2026-05-10",
      datePrecision: "day" as const,
      time: null,
    };

    for (const activeStatus of ["open", "waiting", "someday"] as const) {
      for (const closedStatus of ["done", "dropped"] as const) {
        expect(
          applyEntryMergePatch({
            current: { ...base, status: activeStatus, closedAt: null },
            patch: { status: closedStatus },
            now,
          }),
        ).toEqual({
          ok: true,
          value: { ...base, status: closedStatus, closedAt: now },
        });
      }
    }

    // Letting go of a finished Entry, or marking it Done again, preserves closedAt.
    expect(
      applyEntryMergePatch({
        current: { ...base, status: "done", closedAt: priorClosedAt },
        patch: { status: "dropped" },
        now,
      }),
    ).toEqual({
      ok: true,
      value: { ...base, status: "dropped", closedAt: priorClosedAt },
    });
    expect(
      applyEntryMergePatch({
        current: { ...base, status: "done", closedAt: priorClosedAt },
        patch: { status: "done" },
        now,
      }),
    ).toEqual({
      ok: true,
      value: { ...base, status: "done", closedAt: priorClosedAt },
    });

    // Finishing a Dropped Entry stamps closedAt again.
    expect(
      applyEntryMergePatch({
        current: { ...base, status: "dropped", closedAt: priorClosedAt },
        patch: { status: "done" },
        now,
      }),
    ).toEqual({
      ok: true,
      value: { ...base, status: "done", closedAt: now },
    });

    // Reopening from any closed status clears closedAt.
    for (const closedStatus of ["done", "dropped"] as const) {
      for (const activeStatus of ["open", "waiting", "someday"] as const) {
        expect(
          applyEntryMergePatch({
            current: { ...base, status: closedStatus, closedAt: priorClosedAt },
            patch: { status: activeStatus },
            now,
          }),
        ).toEqual({
          ok: true,
          value: { ...base, status: activeStatus, closedAt: null },
        });
      }
    }

    // Omitting status preserves closedAt.
    expect(
      applyEntryMergePatch({
        current: { ...base, status: "done", closedAt: priorClosedAt },
        patch: { date: "2026-05-11" },
        now,
      }),
    ).toEqual({
      ok: true,
      value: { ...base, dateValue: "2026-05-11", status: "done", closedAt: priorClosedAt },
    });
  });
});

describe("getTodayFolder", () => {
  const today = "2026-12-28";
  const planned = {
    type: "task",
    status: "open",
    date: today,
    time: null,
    deadline: null,
    today,
  } as const;

  it("puts an Entry with one or more Days Overdue in Overdue, even when it is also Fixed", () => {
    expect(getTodayFolder({ ...planned, date: "2026-12-27" })).toBe("overdue");
    expect(getTodayFolder({ ...planned, date: "2026-12-27", time: "09:30" })).toBe("overdue");
    expect(getTodayFolder({ ...planned, date: "2026-12-01", deadline: today })).toBe("overdue");
    expect(getTodayFolder({ ...planned, type: "event", date: "2026-12-20" })).toBe("overdue");
  });

  it("counts a month Date as overdue only after the month ends", () => {
    expect(getTodayFolder({ ...planned, date: "2026-11" })).toBe("overdue");
    expect(
      getTodayFolder({ ...planned, date: "2026-12", deadline: today, today: "2026-12-31" }),
    ).toBe("fixed");
    expect(
      getTodayFolder({ ...planned, date: "2026-12", deadline: today, today: "2027-01-01" }),
    ).toBe("overdue");
  });

  it("puts a Deadline up to 7 days ahead, or already past, in Fixed", () => {
    expect(getTodayFolder({ ...planned, date: null, deadline: "2027-01-04" })).toBe("fixed");
    expect(getTodayFolder({ ...planned, deadline: "2027-01-05" })).toBe("planned");
    expect(getTodayFolder({ ...planned, date: null, deadline: "2026-12-01" })).toBe("fixed");
  });

  it("puts today's Events and today's Entries with a Time in Fixed", () => {
    expect(getTodayFolder({ ...planned, type: "event" })).toBe("fixed");
    expect(getTodayFolder({ ...planned, time: "10:30" })).toBe("fixed");
    expect(getTodayFolder(planned)).toBe("planned");
  });

  it("never puts a Waiting Entry in Overdue", () => {
    const waiting = { ...planned, status: "waiting" } as const;
    expect(getTodayFolder({ ...waiting, date: "2026-12-01" })).toBe("planned");
    expect(getTodayFolder({ ...waiting, date: "2026-12-01", time: "09:30" })).toBe("planned");
    expect(getTodayFolder({ ...waiting, date: "2026-12-01", deadline: today })).toBe("fixed");
    expect(getTodayFolder({ ...waiting, time: "09:30" })).toBe("fixed");
  });

  it("puts a Note in Planned unless its Time or Deadline fixes it", () => {
    const note = { ...planned, type: "note" } as const;
    expect(getTodayFolder(note)).toBe("planned");
    expect(getTodayFolder({ ...note, time: "10:30" })).toBe("fixed");
    expect(getTodayFolder({ ...note, date: "2026-12-01", deadline: today })).toBe("fixed");
  });
});
