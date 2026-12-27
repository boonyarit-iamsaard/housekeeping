import { describe, expect, it } from "vitest";
import type { CalendarEntryInput } from "./calendar.ts";
import {
  CALENDAR_MAX_RANGE_DAYS,
  canDragCalendarEntry,
  canDropCalendarEntry,
  getCalendarEntryAppearances,
  getCalendarMonthGridDays,
  getCalendarRangeMonths,
  getCalendarWeekDays,
  isFixedOnCalendarDay,
  organizeCalendarEntries,
  startOfCalendarWeek,
} from "./calendar.ts";

function makeCalendarEntry(
  overrides: Partial<CalendarEntryInput> & Pick<CalendarEntryInput, "id">,
): CalendarEntryInput {
  return {
    type: "task",
    status: "open",
    date: null,
    time: null,
    deadline: null,
    createdAt: "2026-04-01T08:00:00.000Z",
    ...overrides,
  };
}

describe("calendar week and month boundaries", () => {
  it("exposes a 42-day maximum range", () => {
    expect(CALENDAR_MAX_RANGE_DAYS).toBe(42);
  });

  it("computes Monday-first week start across month and year boundaries", () => {
    // 2026-04-15 is a Wednesday
    expect(startOfCalendarWeek("2026-04-15")).toBe("2026-04-13");
    // 2026-04-13 is Monday, 2026-04-19 is Sunday
    expect(startOfCalendarWeek("2026-04-13")).toBe("2026-04-13");
    expect(startOfCalendarWeek("2026-04-19")).toBe("2026-04-13");
    // Cross-year: 2026-01-01 is Thursday -> week starts 2025-12-29
    expect(startOfCalendarWeek("2026-01-01")).toBe("2025-12-29");
  });

  it("lists the Monday-to-Sunday days of the week holding a date", () => {
    // 2026-05-03 is the Sunday of a week that starts in April
    expect(getCalendarWeekDays("2026-05-03")).toEqual([
      "2026-04-27",
      "2026-04-28",
      "2026-04-29",
      "2026-04-30",
      "2026-05-01",
      "2026-05-02",
      "2026-05-03",
    ]);
  });

  it("builds whole Monday-first month grids (28, 35, or 42 days)", () => {
    // Feb 2021 started on Monday and had 28 days -> exactly 28 days
    const feb2021 = getCalendarMonthGridDays("2021-02");
    expect(feb2021).toHaveLength(28);
    expect(feb2021[0]).toBe("2021-02-01");
    expect(feb2021.at(-1)).toBe("2021-02-28");

    // April 2026 starts on Wednesday (2026-04-01) and ends on Thursday (2026-04-30) -> 35 days
    const apr2026 = getCalendarMonthGridDays("2026-04-15");
    expect(apr2026).toHaveLength(35);
    expect(apr2026[0]).toBe("2026-03-30");
    expect(apr2026.at(-1)).toBe("2026-05-03");

    // March 2026 starts on Sunday (2026-03-01) and ends on Tuesday (2026-03-31) -> 42 days
    const mar2026 = getCalendarMonthGridDays("2026-03");
    expect(mar2026).toHaveLength(42);
    expect(mar2026[0]).toBe("2026-02-23");
    expect(mar2026.at(-1)).toBe("2026-04-05");
  });

  it("returns sorted unique months touched by an inclusive range", () => {
    expect(getCalendarRangeMonths("2026-04-01", "2026-04-30")).toEqual(["2026-04"]);
    expect(getCalendarRangeMonths("2026-03-30", "2026-05-03")).toEqual([
      "2026-03",
      "2026-04",
      "2026-05",
    ]);
    expect(getCalendarRangeMonths("2025-12-29", "2026-01-04")).toEqual(["2025-12", "2026-01"]);
  });
});

describe("isFixedOnCalendarDay", () => {
  it("matches the exact Fixed rule: deadline === day || type === event || time !== null", () => {
    const day = "2026-04-15";

    expect(isFixedOnCalendarDay(makeCalendarEntry({ id: "1", type: "task", date: day }), day)).toBe(
      false,
    );
    expect(isFixedOnCalendarDay(makeCalendarEntry({ id: "2", type: "note", date: day }), day)).toBe(
      false,
    );
    expect(
      isFixedOnCalendarDay(makeCalendarEntry({ id: "3", type: "event", date: day }), day),
    ).toBe(true);
    expect(
      isFixedOnCalendarDay(
        makeCalendarEntry({ id: "4", type: "task", date: day, time: "09:00" }),
        day,
      ),
    ).toBe(true);
    expect(
      isFixedOnCalendarDay(
        makeCalendarEntry({ id: "5", type: "task", date: day, deadline: day }),
        day,
      ),
    ).toBe(true);
    expect(
      isFixedOnCalendarDay(
        makeCalendarEntry({ id: "6", type: "task", date: day, deadline: "2026-04-20" }),
        day,
      ),
    ).toBe(false);
  });
});

describe("getCalendarEntryAppearances", () => {
  it("excludes someday entries completely", () => {
    expect(
      getCalendarEntryAppearances(
        makeCalendarEntry({
          id: "someday",
          status: "someday",
          date: "2026-04-15",
          deadline: "2026-04-20",
        }),
      ),
    ).toEqual({ days: [], month: null });
  });

  it("places open and waiting entries on both Date and Deadline, or once as Fixed when same day", () => {
    for (const status of ["open", "waiting"] as const) {
      // Different date and deadline -> appears on both
      const split = getCalendarEntryAppearances(
        makeCalendarEntry({
          id: `${status}-split`,
          status,
          date: "2026-04-10",
          deadline: "2026-04-18",
        }),
      );
      expect(split).toEqual({
        month: null,
        days: [
          {
            entry: expect.objectContaining({ id: `${status}-split` }),
            day: "2026-04-10",
            kind: "planned",
            isDate: true,
            isDeadline: false,
          },
          {
            entry: expect.objectContaining({ id: `${status}-split` }),
            day: "2026-04-18",
            kind: "fixed",
            isDate: false,
            isDeadline: true,
          },
        ],
      });

      // Same date and deadline -> appears once as Fixed
      const sameDay = getCalendarEntryAppearances(
        makeCalendarEntry({
          id: `${status}-same`,
          status,
          date: "2026-04-15",
          deadline: "2026-04-15",
        }),
      );
      expect(sameDay).toEqual({
        month: null,
        days: [
          {
            entry: expect.objectContaining({ id: `${status}-same` }),
            day: "2026-04-15",
            kind: "fixed",
            isDate: true,
            isDeadline: true,
          },
        ],
      });
    }
  });

  it("places month-precision open/waiting entries in their month and also on their deadline day", () => {
    const entry = makeCalendarEntry({
      id: "month-with-deadline",
      status: "waiting",
      date: "2026-04",
      deadline: "2026-04-20",
    });
    expect(getCalendarEntryAppearances(entry)).toEqual({
      month: "2026-04",
      days: [
        {
          entry,
          day: "2026-04-20",
          kind: "fixed",
          isDate: false,
          isDeadline: true,
        },
      ],
    });
  });

  it("places done and dropped entries once on Date, or on Deadline when they have no Date", () => {
    for (const status of ["done", "dropped"] as const) {
      // Has both date and deadline -> appears only on date
      const withDate = getCalendarEntryAppearances(
        makeCalendarEntry({
          id: `${status}-dated`,
          status,
          date: "2026-04-10",
          deadline: "2026-04-18",
        }),
      );
      expect(withDate.month).toBeNull();
      expect(withDate.days).toHaveLength(1);
      expect(withDate.days[0]).toMatchObject({
        day: "2026-04-10",
        kind: "planned",
        isDate: true,
        isDeadline: false,
      });

      // Month-precision date + deadline -> appears only in month list, not on deadline day
      const withMonth = getCalendarEntryAppearances(
        makeCalendarEntry({
          id: `${status}-month`,
          status,
          date: "2026-04",
          deadline: "2026-04-18",
        }),
      );
      expect(withMonth).toEqual({ days: [], month: "2026-04" });

      // Undated with deadline -> appears once on deadline
      const deadlineOnly = getCalendarEntryAppearances(
        makeCalendarEntry({
          id: `${status}-deadline-only`,
          status,
          date: null,
          deadline: "2026-04-18",
        }),
      );
      expect(deadlineOnly.month).toBeNull();
      expect(deadlineOnly.days).toHaveLength(1);
      expect(deadlineOnly.days[0]).toMatchObject({
        day: "2026-04-18",
        kind: "fixed",
        isDate: false,
        isDeadline: true,
      });
    }
  });

  it("includes notes according to the same placement rules", () => {
    const note = makeCalendarEntry({
      id: "note-1",
      type: "note",
      status: "open",
      date: "2026-04-15",
    });
    expect(getCalendarEntryAppearances(note)).toEqual({
      month: null,
      days: [
        {
          entry: note,
          day: "2026-04-15",
          kind: "planned",
          isDate: true,
          isDeadline: false,
        },
      ],
    });
  });
});

describe("organizeCalendarEntries", () => {
  it("orders Fixed (Deadlines, then timed by Time, then other Events) and Planned/month (oldest created first)", () => {
    const day = "2026-04-15";
    const entries: CalendarEntryInput[] = [
      // Untimed event created later
      makeCalendarEntry({
        id: "e-event-late",
        type: "event",
        date: day,
        createdAt: "2026-04-03T08:00:00.000Z",
      }),
      // Timed task at 14:00
      makeCalendarEntry({
        id: "e-timed-1400",
        type: "task",
        date: day,
        time: "14:00",
        createdAt: "2026-04-01T08:00:00.000Z",
      }),
      // Timed event at 09:30
      makeCalendarEntry({
        id: "e-timed-0930",
        type: "event",
        date: day,
        time: "09:30",
        createdAt: "2026-04-04T08:00:00.000Z",
      }),
      // Deadline with a later time — still comes before timed non-deadlines
      makeCalendarEntry({
        id: "e-deadline-timed",
        type: "task",
        date: day,
        time: "18:00",
        deadline: day,
        createdAt: "2026-04-05T08:00:00.000Z",
      }),
      // Untimed deadline created earlier
      makeCalendarEntry({
        id: "e-deadline-early",
        type: "task",
        date: "2026-04-10",
        deadline: day,
        createdAt: "2026-04-01T07:00:00.000Z",
      }),
      // Planned newer
      makeCalendarEntry({
        id: "p-newer",
        type: "task",
        date: day,
        createdAt: "2026-04-02T09:00:00.000Z",
      }),
      // Planned older
      makeCalendarEntry({
        id: "p-older",
        type: "note",
        date: day,
        createdAt: "2026-04-01T09:00:00.000Z",
      }),
      // Month-precision newer & older
      makeCalendarEntry({
        id: "m-newer",
        date: "2026-04",
        createdAt: "2026-04-02T09:00:00.000Z",
      }),
      makeCalendarEntry({
        id: "m-older",
        date: "2026-04",
        createdAt: "2026-04-01T09:00:00.000Z",
      }),
      // Someday should be omitted
      makeCalendarEntry({
        id: "someday",
        status: "someday",
        date: day,
      }),
    ];

    const organized = organizeCalendarEntries(entries, {
      days: [day],
      months: ["2026-04"],
    });

    const bucket = organized.byDay.get(day);
    expect(bucket?.fixed.map((item) => item.entry.id)).toEqual([
      "e-deadline-early",
      "e-deadline-timed",
      "e-timed-0930",
      "e-timed-1400",
      "e-event-late",
    ]);
    expect(bucket?.planned.map((item) => item.entry.id)).toEqual(["p-older", "p-newer"]);
    expect(organized.byMonth.get("2026-04")?.map((entry) => entry.id)).toEqual([
      "m-older",
      "m-newer",
    ]);
  });
});

describe("calendar dragging", () => {
  const today = "2026-04-15";

  it.each<[string, Partial<CalendarEntryInput>]>([
    ["an open planned task", { date: "2026-04-15" }],
    ["a waiting planned task", { status: "waiting", date: "2026-04-15" }],
    ["a planned note on a past day", { type: "note", date: "2026-04-10" }],
    ["a planned task with a later deadline", { date: "2026-04-15", deadline: "2026-04-20" }],
    ["a task in a month list", { date: "2026-04" }],
    ["a waiting event in a month list", { type: "event", status: "waiting", date: "2026-04" }],
  ])("lets %s be dragged", (_label, overrides) => {
    expect(canDragCalendarEntry(makeCalendarEntry({ id: "e", ...overrides }))).toBe(true);
  });

  it.each<[string, Partial<CalendarEntryInput>]>([
    ["an event on a day", { type: "event", date: "2026-04-15" }],
    ["a timed task", { date: "2026-04-15", time: "09:00" }],
    ["a task on its deadline", { date: "2026-04-15", deadline: "2026-04-15" }],
    ["a task with only a deadline", { deadline: "2026-04-15" }],
    ["a done task", { status: "done", date: "2026-04-15" }],
    ["a dropped task in a month list", { status: "dropped", date: "2026-04" }],
    ["a someday task", { status: "someday", date: "2026-04-15" }],
  ])("keeps %s in place", (_label, overrides) => {
    const entry = makeCalendarEntry({ id: "e", ...overrides });
    expect(canDragCalendarEntry(entry)).toBe(false);
    expect(canDropCalendarEntry({ entry, target: "2026-04-20", today })).toBe(false);
  });

  it.each([
    { name: "today", target: "2026-04-15", allowed: true },
    { name: "a later day", target: "2026-05-01", allowed: true },
    { name: "the current month", target: "2026-04", allowed: true },
    { name: "a later month", target: "2026-05", allowed: true },
    { name: "yesterday", target: "2026-04-14", allowed: false },
    { name: "an earlier month", target: "2026-03", allowed: false },
    { name: "the day it is already on", target: "2026-04-16", allowed: false },
    { name: "an invalid date", target: "2026-04-31", allowed: false },
  ])("judges a planned entry dropped on $name", ({ target, allowed }) => {
    const entry = makeCalendarEntry({ id: "e", date: "2026-04-16" });
    expect(canDropCalendarEntry({ entry, target, today })).toBe(allowed);
  });

  it("lets a month-list event move onto a day but not onto its own month", () => {
    const entry = makeCalendarEntry({ id: "e", type: "event", date: "2026-04" });
    expect(canDropCalendarEntry({ entry, target: "2026-04-20", today })).toBe(true);
    expect(canDropCalendarEntry({ entry, target: "2026-05", today })).toBe(true);
    expect(canDropCalendarEntry({ entry, target: "2026-04", today })).toBe(false);
  });
});
