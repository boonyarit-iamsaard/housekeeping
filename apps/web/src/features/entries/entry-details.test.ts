import { describe, expect, it } from "vitest";
import type { Entry } from "@/core/api/generated/types.gen";
import { buildEntryDetailKinds, formatLateness } from "./entry-details";

function makeEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "entry-1",
    title: "Test entry",
    body: "",
    type: "task",
    status: "open",
    date: null,
    time: null,
    deadline: null,
    area: { id: "area-1", name: "Personal" },
    tags: [],
    isStale: false,
    daysOverdue: null,
    closedAt: null,
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("formatLateness", () => {
  it("returns null when not overdue", () => {
    expect(formatLateness({ isStale: false, daysOverdue: null })).toBeNull();
    expect(formatLateness({ isStale: false, daysOverdue: 0 })).toBeNull();
  });

  it("formats 1 day overdue with singular full words for assistive technology", () => {
    expect(formatLateness({ isStale: false, daysOverdue: 1 })).toEqual({
      text: "1d overdue",
      accessibleText: "1 day overdue",
      isStale: false,
    });
  });

  it("formats 2 to 7 days overdue with plural full words for assistive technology", () => {
    expect(formatLateness({ isStale: false, daysOverdue: 5 })).toEqual({
      text: "5d overdue",
      accessibleText: "5 days overdue",
      isStale: false,
    });
  });

  it("formats stale entries as a pill label with full words for assistive technology", () => {
    expect(formatLateness({ isStale: true, daysOverdue: 59 })).toEqual({
      text: "Stale (59d)",
      accessibleText: "Stale, 59 days overdue",
      isStale: true,
    });
  });
});

describe("buildEntryDetailKinds", () => {
  it("orders details as lateness, deadline, date, time, status, area, tags", () => {
    const entry = makeEntry({
      isStale: false,
      daysOverdue: 5,
      deadline: "2026-05-02",
      date: "2026-04-24",
      time: "14:30",
      status: "waiting",
      area: { id: "area-2", name: "Work" },
      tags: [
        { id: "tag-1", name: "calls" },
        { id: "tag-2", name: "urgent" },
      ],
    });

    expect(buildEntryDetailKinds(entry)).toEqual([
      "lateness",
      "deadline",
      "date",
      "time",
      "status",
      "area",
      "tags",
    ]);
  });

  it("omits open status by default and hides non-open status when omitStatus is true", () => {
    expect(buildEntryDetailKinds(makeEntry({ status: "open" }))).toEqual(["area"]);
    expect(buildEntryDetailKinds(makeEntry({ status: "waiting" }))).toEqual(["status", "area"]);
    expect(buildEntryDetailKinds(makeEntry({ status: "waiting" }), { omitStatus: true })).toEqual([
      "area",
    ]);
    expect(buildEntryDetailKinds(makeEntry({ status: "done" }))).toEqual(["status", "area"]);
    expect(buildEntryDetailKinds(makeEntry({ status: "dropped" }))).toEqual(["status", "area"]);
  });

  it("omits a month-precision date when it matches omitMonthDate, but keeps day-precision dates", () => {
    expect(
      buildEntryDetailKinds(makeEntry({ date: "2026-12" }), { omitMonthDate: "2026-12" }),
    ).toEqual(["area"]);
    expect(
      buildEntryDetailKinds(makeEntry({ date: "2026-12-15" }), { omitMonthDate: "2026-12" }),
    ).toEqual(["date", "area"]);
    expect(
      buildEntryDetailKinds(makeEntry({ date: "2027-01" }), { omitMonthDate: "2026-12" }),
    ).toEqual(["date", "area"]);
  });

  it("includes lateness for stale entries even if daysOverdue is populated", () => {
    expect(buildEntryDetailKinds(makeEntry({ isStale: true, daysOverdue: 12 }))).toEqual([
      "lateness",
      "area",
    ]);
  });
});
