import { describe, expect, it } from "vitest";
import type { Entry } from "@/core/api/generated/types.gen";
import { createEntryUndoAction, hasUndoableEntryChange } from "./undo-model";

function makeEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "entry-1",
    title: "Water plants",
    body: "",
    type: "task",
    status: "open",
    area: { id: "area-1", name: "Personal" },
    tags: [],
    date: "2026-04-15",
    time: null,
    deadline: null,
    daysOverdue: null,
    isStale: false,
    closedAt: null,
    createdAt: "2026-04-10T08:00:00Z",
    updatedAt: "2026-04-10T08:00:00Z",
    ...overrides,
  };
}

describe("hasUndoableEntryChange", () => {
  it("returns false when status, date, and time are unchanged", () => {
    const entry = makeEntry({ status: "open", date: "2026-04-15", time: "09:00" });
    const next = makeEntry({
      status: "open",
      date: "2026-04-15",
      time: "09:00",
      title: "Different title",
      body: "Different body",
    });
    expect(hasUndoableEntryChange(entry, next)).toBe(false);
  });

  it("returns true when status, date, or time changes", () => {
    const entry = makeEntry({ status: "open", date: "2026-04-15", time: "09:00" });
    expect(hasUndoableEntryChange(entry, makeEntry({ status: "done" }))).toBe(true);
    expect(hasUndoableEntryChange(entry, makeEntry({ date: "2026-04-16", time: "09:00" }))).toBe(
      true,
    );
    expect(hasUndoableEntryChange(entry, makeEntry({ date: "2026-04-15", time: "10:00" }))).toBe(
      true,
    );
  });
});

describe("createEntryUndoAction", () => {
  it("returns null when only non-status, non-date fields changed", () => {
    const entry = makeEntry();
    const next = makeEntry({ title: "Edited title", body: "Edited body" });
    expect(createEntryUndoAction({ entry, next })).toBeNull();
  });

  it("captures earlier status, date, and time for status transitions", () => {
    const entry = makeEntry({ status: "open", date: "2026-04-15", time: "08:00" });
    const done = makeEntry({ status: "done", date: "2026-04-15", time: "08:00" });

    const action = createEntryUndoAction({ entry, next: done });
    expect(action).not.toBeNull();
    expect(action).toMatchObject({ message: 'Marked "Water plants"', outcome: "done" });
    expect(action?.items).toEqual([
      { id: "entry-1", status: "open", date: "2026-04-15", time: "08:00" },
    ]);
  });

  it("describes waiting, someday, dropped, reopen, and date changes", () => {
    const openEntry = makeEntry({ status: "open", date: "2026-04-15" });
    expect(
      createEntryUndoAction({ entry: openEntry, next: makeEntry({ status: "waiting" }) }),
    ).toMatchObject({ message: 'Moved "Water plants"', outcome: "to Waiting" });
    expect(
      createEntryUndoAction({ entry: openEntry, next: makeEntry({ status: "someday" }) }),
    ).toMatchObject({ message: 'Moved "Water plants"', outcome: "to Someday" });
    expect(
      createEntryUndoAction({ entry: openEntry, next: makeEntry({ status: "dropped" }) })?.message,
    ).toBe('Dropped "Water plants"');
    expect(
      createEntryUndoAction({
        entry: makeEntry({ status: "done" }),
        next: makeEntry({ status: "open" }),
      })?.message,
    ).toBe('Reopened "Water plants"');
    expect(
      createEntryUndoAction({
        entry: openEntry,
        next: makeEntry({ date: null, time: null }),
      })?.message,
    ).toBe('Cleared date for "Water plants"');
    expect(
      createEntryUndoAction({
        entry: openEntry,
        next: makeEntry({ date: "2026-04-20" }),
      })?.message,
    ).toBe('Updated date for "Water plants"');
  });

  it("restores each entry of a bulk change to its own values and skips unchanged ones", () => {
    const open = makeEntry({ id: "a", status: "open", date: "2026-04-15", time: "08:00" });
    const waiting = makeEntry({ id: "b", status: "waiting", date: "2026-05" });
    const done = makeEntry({ id: "c", status: "done", date: null });
    const action = createEntryUndoAction(
      ...[open, waiting, done].map((entry) => ({
        entry,
        next: { ...entry, status: "done" as const },
      })),
    );
    expect(action).toMatchObject({ message: "Marked 2 entries", outcome: "done" });
    expect(action?.items).toEqual([
      { id: "a", status: "open", date: "2026-04-15", time: "08:00" },
      { id: "b", status: "waiting", date: "2026-05", time: null },
    ]);
  });
});
