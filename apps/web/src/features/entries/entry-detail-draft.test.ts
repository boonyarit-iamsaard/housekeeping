import { describe, expect, it } from "vitest";
import type { Entry } from "@/core/api/generated/types.gen";
import {
  applyEntryQuickDate,
  applyEntryQuickStatus,
  createEntryDetailDraft,
  isEntryDetailDraftDirty,
  rebaseEntryDetailDraft,
  toUpdateEntryRequest,
} from "./entry-detail-draft";

function makeEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "entry-1",
    title: "Buy milk",
    body: "2% organic",
    type: "task",
    status: "open",
    area: { id: "area-personal", name: "Personal" },
    tags: [{ id: "tag-1", name: "errands" }],
    date: "2026-04-20",
    time: "09:30",
    deadline: "2026-04-25",
    daysOverdue: null,
    isStale: false,
    closedAt: null,
    createdAt: "2026-04-10T08:00:00Z",
    updatedAt: "2026-04-10T08:00:00Z",
    ...overrides,
  };
}

describe("createEntryDetailDraft", () => {
  it("builds a draft from an entry", () => {
    const entry = makeEntry();
    expect(createEntryDetailDraft(entry)).toEqual({
      title: "Buy milk",
      body: "2% organic",
      type: "task",
      status: "open",
      areaId: "area-personal",
      tags: ["errands"],
      dateDraft: {
        precision: "day",
        date: "2026-04-20",
        time: "09:30",
      },
      deadline: "2026-04-25",
    });
  });

  it("maps null date and null deadline to none precision and empty string", () => {
    const entry = makeEntry({ date: null, time: null, deadline: null, tags: [] });
    expect(createEntryDetailDraft(entry)).toEqual({
      title: "Buy milk",
      body: "2% organic",
      type: "task",
      status: "open",
      areaId: "area-personal",
      tags: [],
      dateDraft: { precision: "none" },
      deadline: "",
    });
  });
});

describe("isEntryDetailDraftDirty", () => {
  it("returns false for an unmodified draft", () => {
    const entry = makeEntry();
    const draft = createEntryDetailDraft(entry);
    expect(isEntryDetailDraftDirty(entry, draft)).toBe(false);
  });

  it("detects edits to scalar fields, tags, dateDraft, and deadline", () => {
    const entry = makeEntry();
    const base = createEntryDetailDraft(entry);

    expect(isEntryDetailDraftDirty(entry, { ...base, title: "Buy milk " })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, body: "" })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, type: "event" })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, status: "waiting" })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, areaId: "area-work" })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, tags: ["errands", "urgent"] })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, tags: [] })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, deadline: "" })).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...base, dateDraft: { precision: "none" } })).toBe(
      true,
    );
    expect(
      isEntryDetailDraftDirty(entry, {
        ...base,
        dateDraft: { precision: "day", date: "2026-04-21", time: "09:30" },
      }),
    ).toBe(true);
    expect(
      isEntryDetailDraftDirty(entry, {
        ...base,
        dateDraft: { precision: "day", date: "2026-04-20", time: "" },
      }),
    ).toBe(true);
  });

  it("detects precision change even when resulting date patch is empty", () => {
    const entry = makeEntry({ date: null, time: null });
    const base = createEntryDetailDraft(entry);
    expect(
      isEntryDetailDraftDirty(entry, {
        ...base,
        dateDraft: { precision: "day", date: "", time: "" },
      }),
    ).toBe(true);
  });

  it("returns false when edits are reverted back to the original entry", () => {
    const entry = makeEntry();
    const base = createEntryDetailDraft(entry);
    const edited = { ...base, title: "Changed" };
    expect(isEntryDetailDraftDirty(entry, edited)).toBe(true);
    expect(isEntryDetailDraftDirty(entry, { ...edited, title: entry.title })).toBe(false);
  });
});

describe("rebaseEntryDetailDraft", () => {
  const baseline = makeEntry({ date: "2026-04-15", time: null });
  const next = makeEntry({ date: "2026-05", time: null });

  it("takes the newer Date and keeps the other unsaved edits", () => {
    const draft = { ...createEntryDetailDraft(baseline), title: "Changed" };
    expect(rebaseEntryDetailDraft({ draft, baseline, next })).toEqual({
      ...draft,
      dateDraft: { precision: "month", date: "2026-05" },
    });
  });

  it("keeps a Date the owner has edited", () => {
    const draft = {
      ...createEntryDetailDraft(baseline),
      dateDraft: { precision: "day" as const, date: "2026-04-20", time: "" },
    };
    expect(rebaseEntryDetailDraft({ draft, baseline, next })).toEqual(draft);
  });

  it("takes the newer status, unless the owner has edited it", () => {
    const done = makeEntry({ date: "2026-04-15", time: null, status: "done" });
    const draft = { ...createEntryDetailDraft(baseline), title: "Changed" };
    expect(rebaseEntryDetailDraft({ draft, baseline, next: done })).toEqual({
      ...draft,
      status: "done",
    });

    const edited = { ...draft, status: "someday" as const };
    expect(rebaseEntryDetailDraft({ draft: edited, baseline, next: done })).toEqual(edited);
  });
});

describe("toUpdateEntryRequest", () => {
  it("returns an error when the trimmed title is empty", () => {
    const draft = createEntryDetailDraft(makeEntry({ title: "   " }));
    expect(toUpdateEntryRequest(draft)).toEqual({ ok: false, error: "Title is required." });
  });

  it("serializes trimmed title, tags, date patch, and nullable deadline", () => {
    const draft = createEntryDetailDraft(
      makeEntry({
        title: "  Buy oat milk  ",
        deadline: null,
        date: "2026-05",
        time: null,
      }),
    );
    expect(toUpdateEntryRequest(draft)).toEqual({
      ok: true,
      value: {
        title: "Buy oat milk",
        body: "2% organic",
        type: "task",
        status: "open",
        areaId: "area-personal",
        tags: ["errands"],
        date: "2026-05",
        time: null,
        deadline: null,
      },
    });
  });
});

describe("applyEntryQuickStatus", () => {
  it("sets the target status and toggles back to open when already active", () => {
    const draft = createEntryDetailDraft(makeEntry({ title: "Edited title", status: "open" }));
    const waiting = applyEntryQuickStatus(draft, "waiting");
    expect(waiting.status).toBe("waiting");
    expect(waiting.title).toBe("Edited title");

    const reopened = applyEntryQuickStatus(waiting, "waiting");
    expect(reopened.status).toBe("open");

    const done = applyEntryQuickStatus(reopened, "done");
    expect(done.status).toBe("done");
    expect(applyEntryQuickStatus(done, "done").status).toBe("open");
  });

  it("produces one update request containing unsaved edits and the new status", () => {
    const draft = {
      ...createEntryDetailDraft(makeEntry({ status: "open" })),
      title: "Updated title",
      body: "Updated body",
    };
    const result = toUpdateEntryRequest(applyEntryQuickStatus(draft, "done"));
    expect(result).toEqual({
      ok: true,
      value: {
        title: "Updated title",
        body: "Updated body",
        type: "task",
        status: "done",
        areaId: "area-personal",
        tags: ["errands"],
        date: "2026-04-20",
        time: "09:30",
        deadline: "2026-04-25",
      },
    });
  });

  it("fails validation when an unsaved title is empty", () => {
    const draft = {
      ...createEntryDetailDraft(makeEntry({ status: "open" })),
      title: "   ",
    };
    expect(toUpdateEntryRequest(applyEntryQuickStatus(draft, "done"))).toEqual({
      ok: false,
      error: "Title is required.",
    });
  });
});

describe("applyEntryQuickDate", () => {
  it("preserves existing time when patch omits time and clears date when null", () => {
    const draft = {
      ...createEntryDetailDraft(makeEntry({ date: "2026-04-20", time: "09:30" })),
      title: "Edited title",
    };

    const moved = applyEntryQuickDate(draft, { date: "2026-04-21" });
    expect(moved.title).toBe("Edited title");
    expect(moved.dateDraft).toEqual({
      precision: "day",
      date: "2026-04-21",
      time: "09:30",
    });

    const clearedTime = applyEntryQuickDate(draft, { date: "2026-04-21", time: null });
    expect(clearedTime.dateDraft).toEqual({
      precision: "day",
      date: "2026-04-21",
      time: "",
    });

    const inbox = applyEntryQuickDate(draft, { date: null });
    expect(inbox.dateDraft).toEqual({ precision: "none" });
  });
});
