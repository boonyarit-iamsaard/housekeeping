import type { Database } from "@housekeeping/database/connection";
import { areas, entries } from "@housekeeping/database/domain";
import { seedDefaultAreas } from "@housekeeping/database/seed-areas";
import { createTestUser, setupTestDatabase } from "@housekeeping/database/testing";
import { computeOverdueSignals } from "@housekeeping/domain/entry";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { CreateEntryInput } from "./entries.schemas.ts";
import {
  decodeEntriesCursor,
  entrySortColumnSchema,
  listEntriesQuerySchema,
  listEntriesViewSchema,
  sortDirectionSchema,
} from "./entries.schemas.ts";
import type { ListEntriesOptions } from "./entries.store.ts";
import {
  batchUpdateEntries,
  countEntries,
  createEntry,
  deleteEntry,
  getEntry,
  listEntries,
  updateEntry,
} from "./entries.store.ts";

const { withRollback, committed } = setupTestDatabase();

function makeInput(
  overrides: Partial<CreateEntryInput> & Pick<CreateEntryInput, "title">,
): CreateEntryInput {
  return {
    body: "",
    type: "task",
    status: "open",
    date: null,
    time: null,
    deadline: null,
    ...overrides,
  };
}

async function setupUser(db: Database) {
  const user = await createTestUser(db);
  await seedDefaultAreas(db, user.id);
  const userAreas = await db
    .select({ id: areas.id, name: areas.name, isProtected: areas.isProtected })
    .from(areas)
    .where(eq(areas.userId, user.id));
  const personal = userAreas.find((a) => a.isProtected);
  const work = userAreas.find((a) => a.name === "Work");
  if (personal === undefined || work === undefined) {
    throw new Error("Expected default Personal and Work areas");
  }
  return { userId: user.id, personal, work };
}

async function createEntries(
  db: Database,
  { userId, inputs }: Readonly<{ userId: string; inputs: readonly CreateEntryInput[] }>,
) {
  for (const input of inputs) {
    const created = await createEntry(db, { userId, input });
    expect(created.ok, input.title).toBe(true);
  }
}

async function collectPages(db: Database, options: Readonly<ListEntriesOptions>) {
  const pages: string[][] = [];
  let rawCursor: string | null = null;
  do {
    const cursor = rawCursor === null ? undefined : decodeEntriesCursor(rawCursor);
    if (cursor === null) {
      throw new Error("Expected listEntries to return a decodable cursor");
    }
    const page = await listEntries(db, { ...options, cursor });
    pages.push(page.items.map((item) => item.title));
    rawCursor = page.nextCursor;
  } while (rawCursor !== null && pages.length < 50);
  return pages;
}

async function expectPagedTitles(
  db: Database,
  { expected, ...options }: Readonly<ListEntriesOptions & { expected: readonly string[] }>,
) {
  for (const limit of [1, 2, 3]) {
    const pages = await collectPages(db, { ...options, limit });
    expect(pages.flat(), `${options.view} with limit=${limit}`).toEqual(expected);
    // An exact multiple of the limit must not produce an empty last page.
    expect(pages).toHaveLength(Math.ceil(expected.length / limit));
  }
}

describe("entries.store integration", () => {
  it("creates entries with defaults, deduplicates tags case-insensitively, and validates area/time", async () => {
    await withRollback(async (db) => {
      const { userId, personal } = await setupUser(db);
      const other = await setupUser(db);
      const now = new Date("2026-04-15T10:00:00.000Z");

      // Default creation with Personal area and trimmed/deduped tags.
      const created = await createEntry(db, {
        userId,
        input: makeInput({
          title: "Buy milk",
          tags: ["Errands", "errands", "Home"],
        }),
        now,
      });
      expect(created.ok).toBe(true);
      if (!created.ok) {
        return;
      }
      expect(created.value.location).toBe(`/v1/entries/${created.value.entry.id}`);
      expect(created.value.entry).toMatchObject({
        title: "Buy milk",
        body: "",
        type: "task",
        status: "open",
        area: { id: personal.id, name: "Personal" },
        date: null,
        time: null,
        deadline: null,
        closedAt: null,
      });
      expect(created.value.entry.tags.map((t) => t.name)).toEqual(["Errands", "Home"]);
      const errandsTagId = created.value.entry.tags[0]?.id;

      // Second entry reusing tag in different case shares the same tag id.
      const second = await createEntry(db, {
        userId,
        input: makeInput({ title: "Pick up parcel", tags: ["ERRANDS"] }),
        now,
      });
      expect(second.ok).toBe(true);
      if (!second.ok) {
        return;
      }
      expect(second.value.entry.tags).toEqual([{ id: errandsTagId, name: "Errands" }]);

      // Closed initial status sets closedAt.
      const closed = await createEntry(db, {
        userId,
        input: makeInput({ title: "Already done", status: "done" }),
        now,
      });
      expect(closed.ok).toBe(true);
      if (!closed.ok) {
        return;
      }
      expect(closed.value.entry.closedAt).toBe(now.toISOString());

      // Rejects time on month-precision or null date.
      const badMonthTime = await createEntry(db, {
        userId,
        input: makeInput({ title: "Bad time", date: "2026-05", time: "10:00" }),
      });
      expect(badMonthTime).toEqual({ ok: false, error: { code: "invalid-time-date" } });

      const badNullTime = await createEntry(db, {
        userId,
        input: makeInput({ title: "Bad null time", time: "10:00" }),
      });
      expect(badNullTime).toEqual({ ok: false, error: { code: "invalid-time-date" } });

      // Rejects another user's area.
      const foreignArea = await createEntry(db, {
        userId,
        input: makeInput({ title: "Foreign area", areaId: other.personal.id }),
      });
      expect(foreignArea).toEqual({ ok: false, error: { code: "area-not-found" } });
    });
  });

  it("enforces idempotency replay, payload conflict, and concurrent race safety", async () => {
    const db = committed();
    const { userId } = await setupUser(db);
    const key = `store-idem-${process.pid}-${Date.now()}`;

    const first = await createEntry(db, {
      userId,
      input: makeInput({ title: "Buy milk" }),
      idempotencyKey: key,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }

    const replay = await createEntry(db, {
      userId,
      input: makeInput({ title: "Buy milk" }),
      idempotencyKey: key,
    });
    expect(replay).toEqual(first);

    const conflict = await createEntry(db, {
      userId,
      input: makeInput({ title: "Buy bread" }),
      idempotencyKey: key,
    });
    expect(conflict).toEqual({ ok: false, error: { code: "idempotency-conflict" } });

    const inbox = await listEntries(db, { userId, view: "inbox" });
    expect(inbox.items).toHaveLength(1);

    // Concurrent identical requests both resolve to the same entry.
    const concurrentKey = `store-concurrent-${process.pid}-${Date.now()}`;
    const [c1, c2] = await Promise.all([
      createEntry(db, {
        userId,
        input: makeInput({ title: "Concurrent capture" }),
        idempotencyKey: concurrentKey,
      }),
      createEntry(db, {
        userId,
        input: makeInput({ title: "Concurrent capture" }),
        idempotencyKey: concurrentKey,
      }),
    ]);
    expect(c1.ok).toBe(true);
    expect(c2.ok).toBe(true);
    if (c1.ok && c2.ok) {
      expect(c1.value.entry.id).toBe(c2.value.entry.id);
    }
  });

  it("handles getEntry, updateEntry merge-patch rules, closedAt transitions, tag replacement, deleteEntry, and ownership", async () => {
    await withRollback(async (db) => {
      const { userId } = await setupUser(db);
      const other = await setupUser(db);
      const t1 = new Date("2026-04-15T10:00:00.000Z");
      const t2 = new Date("2026-04-16T12:00:00.000Z");
      const t3 = new Date("2026-04-17T14:00:00.000Z");

      const created = await createEntry(db, {
        userId,
        input: makeInput({
          title: "Dentist",
          type: "event",
          date: "2026-05-10",
          time: "14:30",
          tags: ["Health", "Errands"],
        }),
        now: t1,
      });
      expect(created.ok).toBe(true);
      if (!created.ok) {
        return;
      }
      const entryId = created.value.entry.id;

      // Ownership isolation.
      expect(await getEntry(db, { userId: other.userId, entryId })).toEqual({
        ok: false,
        error: { code: "not-found" },
      });
      expect(
        await updateEntry(db, {
          userId: other.userId,
          entryId,
          patch: { title: "Hijack" },
        }),
      ).toEqual({ ok: false, error: { code: "not-found" } });
      expect(await deleteEntry(db, { userId: other.userId, entryId })).toEqual({
        ok: false,
        error: { code: "not-found" },
      });

      // getEntry computes overdue signals when today is provided.
      const fetchedOverdue = await getEntry(db, { userId, entryId, today: "2026-05-20" });
      expect(fetchedOverdue.ok).toBe(true);
      if (fetchedOverdue.ok) {
        expect(fetchedOverdue.value).toMatchObject({ daysOverdue: 10, isStale: true });
      }

      // Invalid area rejected.
      expect(
        await updateEntry(db, {
          userId,
          entryId,
          patch: { areaId: other.personal.id },
        }),
      ).toEqual({ ok: false, error: { code: "area-not-found" } });

      // Explicit time with month-precision date rejected.
      expect(
        await updateEntry(db, {
          userId,
          entryId,
          patch: { date: "2026-05", time: "14:30" },
        }),
      ).toEqual({ ok: false, error: { code: "invalid-time-date" } });

      // Switching to month precision without time auto-clears time and preserves tags.
      const toMonth = await updateEntry(db, {
        userId,
        entryId,
        patch: { date: "2026-05" },
        now: t2,
      });
      expect(toMonth.ok).toBe(true);
      if (toMonth.ok) {
        expect(toMonth.value).toMatchObject({ date: "2026-05", time: null });
        expect(toMonth.value.tags.map((t) => t.name)).toEqual(["Errands", "Health"]);
      }

      // Closing sets closedAt; done -> dropped preserves closedAt; reopen clears it.
      const toDone = await updateEntry(db, {
        userId,
        entryId,
        patch: { status: "done" },
        now: t2,
      });
      expect(toDone.ok).toBe(true);
      if (toDone.ok) {
        expect(toDone.value).toMatchObject({ status: "done", closedAt: t2.toISOString() });
      }

      const toDropped = await updateEntry(db, {
        userId,
        entryId,
        patch: { status: "dropped" },
        now: t3,
      });
      expect(toDropped.ok).toBe(true);
      if (toDropped.ok) {
        expect(toDropped.value).toMatchObject({ status: "dropped", closedAt: t2.toISOString() });
      }

      const reopened = await updateEntry(db, {
        userId,
        entryId,
        patch: { status: "open" },
        now: t3,
      });
      expect(reopened.ok).toBe(true);
      if (reopened.ok) {
        expect(reopened.value).toMatchObject({ status: "open", closedAt: null });
      }

      // Tag replacement and clearing.
      const replaced = await updateEntry(db, {
        userId,
        entryId,
        patch: { tags: ["Medical"] },
      });
      expect(replaced.ok).toBe(true);
      if (replaced.ok) {
        expect(replaced.value.tags.map((t) => t.name)).toEqual(["Medical"]);
      }

      const clearedTags = await updateEntry(db, {
        userId,
        entryId,
        patch: { tags: [] },
      });
      expect(clearedTags.ok).toBe(true);
      if (clearedTags.ok) {
        expect(clearedTags.value.tags).toEqual([]);
      }

      // Clearing date on a timed entry auto-clears time.
      await updateEntry(db, {
        userId,
        entryId,
        patch: { date: "2026-05-12", time: "09:00" },
      });
      const clearedDate = await updateEntry(db, {
        userId,
        entryId,
        patch: { date: null },
      });
      expect(clearedDate.ok).toBe(true);
      if (clearedDate.ok) {
        expect(clearedDate.value).toMatchObject({ date: null, time: null });
      }

      // Delete removes entry.
      expect(await deleteEntry(db, { userId, entryId })).toEqual({ ok: true, value: undefined });
      expect(await getEntry(db, { userId, entryId })).toEqual({
        ok: false,
        error: { code: "not-found" },
      });
    });
  });

  it("filters and sorts today, inbox, waiting, someday, stale, and future-log views", async () => {
    await withRollback(async (db) => {
      const { userId } = await setupUser(db);
      const today = "2026-04-15";

      const inbox1 = await createEntry(db, {
        userId,
        input: makeInput({ title: "Inbox first" }),
      });
      const inbox2 = await createEntry(db, {
        userId,
        input: makeInput({ title: "Inbox second" }),
      });
      expect(inbox1.ok && inbox2.ok).toBe(true);
      if (!inbox1.ok || !inbox2.ok) {
        return;
      }

      // Urgent waiting deadline (within 7 days) surfaces first in Today.
      await createEntry(db, {
        userId,
        input: makeInput({
          title: "Waiting urgent deadline",
          status: "waiting",
          deadline: "2026-04-20",
        }),
      });
      // Closed entries with urgent deadlines do NOT surface in Today.
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Done urgent deadline", status: "done", deadline: "2026-04-16" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({
          title: "Dropped urgent deadline",
          status: "dropped",
          deadline: "2026-04-16",
        }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Stale overdue task", date: "2026-04-05" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Past month task", date: "2026-03" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Current month task", date: "2026-04" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Yesterday note", type: "note", date: "2026-04-14" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Today note", type: "note", date: today }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Today untimed task", date: today }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Morning event", type: "event", date: today, time: "09:00" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "Someday parked", status: "someday", date: "2026-06" }),
      });

      const inboxRes = await listEntries(db, { userId, view: "inbox" });
      expect(inboxRes.items.map((i) => i.title)).toEqual(["Inbox second", "Inbox first"]);

      const todayRes = await listEntries(db, { userId, view: "today", today });
      expect(todayRes.items.map((i) => i.title)).toEqual([
        "Waiting urgent deadline",
        "Past month task",
        "Stale overdue task",
        "Morning event",
        "Today note",
        "Today untimed task",
      ]);

      const waitingRes = await listEntries(db, { userId, view: "waiting" });
      expect(waitingRes.items.map((i) => i.title)).toEqual(["Waiting urgent deadline"]);

      const somedayRes = await listEntries(db, { userId, view: "someday" });
      expect(somedayRes.items.map((i) => i.title)).toEqual(["Someday parked"]);

      const staleRes = await listEntries(db, { userId, view: "stale", today });
      expect(staleRes.items.map((i) => i.title)).toEqual(["Past month task", "Stale overdue task"]);
      expect(staleRes.items[0]).toMatchObject({ daysOverdue: 15, isStale: true, date: "2026-03" });
      expect(staleRes.items[1]).toMatchObject({ daysOverdue: 10, isStale: true });

      // Future Log: month-precision before day-precision, includeClosed toggle.
      await createEntry(db, {
        userId,
        input: makeInput({ title: "May day", date: "2026-05-10" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "May month", date: "2026-05" }),
      });
      await createEntry(db, {
        userId,
        input: makeInput({ title: "May done", status: "done", date: "2026-05-05" }),
      });

      const futureDefault = await listEntries(db, { userId, view: "future-log", today });
      expect(futureDefault.items.map((i) => i.title)).toEqual([
        "Current month task",
        "Stale overdue task",
        "Yesterday note",
        "Morning event",
        "Today note",
        "Today untimed task",
        "May month",
        "May day",
      ]);

      const futureWithClosed = await listEntries(db, {
        userId,
        view: "future-log",
        today,
        includeClosed: true,
      });
      expect(futureWithClosed.items.map((i) => i.title)).toEqual([
        "Current month task",
        "Stale overdue task",
        "Yesterday note",
        "Morning event",
        "Today note",
        "Today untimed task",
        "May month",
        "May done",
        "May day",
      ]);
    });
  });

  it("supports view=all escaped search, filters, and cursor pagination", async () => {
    await withRollback(async (db) => {
      const { userId, work } = await setupUser(db);

      const e1 = await createEntry(db, {
        userId,
        input: makeInput({
          title: "Tax 100% filing",
          body: "Check receipt_2026",
          type: "task",
          status: "open",
          areaId: work.id,
          tags: ["finance"],
        }),
      });
      const e2 = await createEntry(db, {
        userId,
        input: makeInput({
          title: "Team offsite",
          body: "Book venue",
          type: "event",
          status: "waiting",
          areaId: work.id,
          tags: ["team"],
        }),
      });
      const e3 = await createEntry(db, {
        userId,
        input: makeInput({
          title: "Completed memo",
          body: "1000 dollars approved",
          type: "note",
          status: "done",
          tags: ["finance"],
        }),
      });
      const e4 = await createEntry(db, {
        userId,
        input: makeInput({
          title: "Old idea",
          body: "Skip this",
          type: "task",
          status: "dropped",
        }),
      });
      expect(e1.ok && e2.ok && e3.ok && e4.ok).toBe(true);
      if (!e1.ok || !e2.ok || !e3.ok || !e4.ok) {
        return;
      }

      const financeTagId = e1.value.entry.tags[0]?.id;
      expect(financeTagId).toBeDefined();

      // Escaped ILIKE search.
      const percent = await listEntries(db, { userId, view: "all", q: "100%" });
      expect(percent.items.map((i) => i.id)).toEqual([e1.value.entry.id]);

      const underscore = await listEntries(db, { userId, view: "all", q: "receipt_" });
      expect(underscore.items.map((i) => i.id)).toEqual([e1.value.entry.id]);

      // Status, type, area, and tag filters.
      const active = await listEntries(db, {
        userId,
        view: "all",
        statuses: ["open", "waiting", "someday"],
      });
      expect(active.items.map((i) => i.id).sort()).toEqual(
        [e1.value.entry.id, e2.value.entry.id].sort(),
      );

      const events = await listEntries(db, { userId, view: "all", type: "event" });
      expect(events.items.map((i) => i.id)).toEqual([e2.value.entry.id]);

      const inWork = await listEntries(db, { userId, view: "all", areaId: work.id });
      expect(inWork.items.map((i) => i.id).sort()).toEqual(
        [e1.value.entry.id, e2.value.entry.id].sort(),
      );

      const tagged = await listEntries(db, { userId, view: "all", tagId: financeTagId });
      expect(tagged.items.map((i) => i.id).sort()).toEqual(
        [e1.value.entry.id, e3.value.entry.id].sort(),
      );

      // Cursor pagination across all 4 entries with limit = 2.
      const page1 = await listEntries(db, { userId, view: "all", limit: 2 });
      expect(page1.items).toHaveLength(2);
      expect(page1.nextCursor).not.toBeNull();
      if (page1.nextCursor === null) {
        return;
      }

      const cursor = decodeEntriesCursor(page1.nextCursor) ?? undefined;
      expect(cursor).toBeDefined();
      const page2 = await listEntries(db, { userId, view: "all", limit: 2, cursor });
      expect(page2.items).toHaveLength(2);
      expect(page2.nextCursor).toBeNull();

      const combinedIds = [...page1.items.map((i) => i.id), ...page2.items.map((i) => i.id)];
      expect(new Set(combinedIds).size).toBe(4);
    });
  });

  it("filters view=all by when Entries were closed, latest closed first", async () => {
    await withRollback(async (db) => {
      const { userId, work } = await setupUser(db);
      const other = await setupUser(db);
      const closedFrom = new Date("2026-04-28T17:00:00.000Z");
      const closedBefore = new Date("2026-04-29T17:00:00.000Z");
      const range = { view: "all", statuses: ["done"], closedFrom, closedBefore } as const;

      async function close({ now, ...input }: Parameters<typeof makeInput>[0] & { now: string }) {
        const created = await createEntry(db, {
          userId,
          input: makeInput({ status: "done", ...input }),
          now: new Date(now),
        });
        if (!created.ok) {
          throw new Error(`Could not create ${input.title}`);
        }
        return created.value.entry;
      }

      await close({ title: "Just too early", now: "2026-04-28T16:59:59.999Z" });
      const first = await close({
        title: "At the start",
        now: "2026-04-28T17:00:00.000Z",
        areaId: work.id,
        tags: ["home"],
      });
      await close({ title: "Midday", now: "2026-04-29T05:00:00.000Z", areaId: work.id });
      await close({ title: "At the last moment", now: "2026-04-29T16:59:59.999Z" });
      await close({ title: "Just too late", now: "2026-04-29T17:00:00.000Z" });
      await close({ title: "Let go", now: "2026-04-29T06:00:00.000Z", status: "dropped" });
      await createEntry(db, { userId, input: makeInput({ title: "Still open" }) });
      await createEntry(db, {
        userId: other.userId,
        input: makeInput({ title: "Not mine", status: "done" }),
        now: new Date("2026-04-29T05:00:00.000Z"),
      });

      // A later edit must not move an Entry up: the order is when it was closed.
      await updateEntry(db, {
        userId,
        entryId: first.id,
        patch: { body: "Edited later" },
        now: new Date("2026-05-02T00:00:00.000Z"),
      });

      await expectPagedTitles(db, {
        userId,
        ...range,
        expected: ["At the last moment", "Midday", "At the start"],
      });
      await expectPagedTitles(db, {
        userId,
        ...range,
        areaId: work.id,
        expected: ["Midday", "At the start"],
      });
      await expectPagedTitles(db, {
        userId,
        ...range,
        tagId: first.tags[0]?.id,
        expected: ["At the start"],
      });

      // Each bound also works alone, and without a Status it covers Dropped Entries.
      await expectPagedTitles(db, {
        userId,
        view: "all",
        closedFrom: new Date("2026-04-29T06:00:00.000Z"),
        expected: ["Just too late", "At the last moment", "Let go"],
      });
      await expectPagedTitles(db, {
        userId,
        view: "all",
        closedBefore: closedFrom,
        expected: ["Just too early"],
      });
    });
  });

  it("counts a Dropped Entry as closed when it is marked Done", async () => {
    await withRollback(async (db) => {
      const { userId } = await setupUser(db);
      const dropped = await createEntry(db, {
        userId,
        input: makeInput({ title: "Finished after all", status: "dropped" }),
        now: new Date("2026-04-20T05:00:00.000Z"),
      });
      if (!dropped.ok) {
        throw new Error("Could not create the Dropped Entry");
      }
      await updateEntry(db, {
        userId,
        entryId: dropped.value.entry.id,
        patch: { status: "done" },
        now: new Date("2026-04-29T05:00:00.000Z"),
      });

      await expectPagedTitles(db, {
        userId,
        view: "all",
        statuses: ["done"],
        closedFrom: new Date("2026-04-28T17:00:00.000Z"),
        closedBefore: new Date("2026-04-29T17:00:00.000Z"),
        expected: ["Finished after all"],
      });
    });
  });

  it("pages through every view in sort order without gaps or repeats", async () => {
    await withRollback(async (db) => {
      const { userId } = await setupUser(db);
      const today = "2026-04-15";

      // Inserted out of order; full ties fall back to the time-ordered id.
      const inputs: readonly CreateEntryInput[] = [
        // A deadline past the lookahead window must not count as urgent.
        makeInput({
          title: "today timed late",
          date: today,
          time: "17:00",
          deadline: "2026-04-23",
        }),
        makeInput({ title: "today untimed 1", date: today }),
        makeInput({ title: "today untimed 2", date: today }),
        makeInput({ title: "today timed early", type: "event", date: today, time: "09:00" }),
        makeInput({ title: "stale day at month end", date: "2026-03-31" }),
        makeInput({ title: "stale month", date: "2026-03" }),
        makeInput({ title: "stale oldest", date: "2026-02-10" }),
        makeInput({ title: "urgent undated", status: "waiting", deadline: "2026-04-20" }),
        makeInput({ title: "urgent dated", date: "2026-06-01", deadline: "2026-04-20" }),
        makeInput({ title: "urgent first", date: "2026-07", deadline: "2026-04-16" }),
        makeInput({ title: "month precision", date: "2026-06" }),
        makeInput({ title: "inbox 1" }),
        makeInput({ title: "inbox 2" }),
        makeInput({ title: "inbox 3" }),
        makeInput({ title: "waiting 1", status: "waiting" }),
        makeInput({ title: "waiting 2", status: "waiting" }),
        makeInput({ title: "someday 1", status: "someday" }),
        makeInput({ title: "someday 2", status: "someday" }),
        makeInput({ title: "someday 3", status: "someday" }),
      ];
      await createEntries(db, { userId, inputs });
      // The database clock is constant within the transaction, so created_at
      // ties everywhere; move one row to prove created_at outranks the id.
      await db
        .update(entries)
        .set({ createdAt: new Date("2026-04-01T10:00:00.000Z") })
        .where(and(eq(entries.userId, userId), eq(entries.title, "today untimed 2")));

      const expected = {
        today: [
          "urgent first",
          "urgent dated",
          "urgent undated",
          "stale oldest",
          // Same effective date: Today falls through to creation order, while
          // Stale puts the earlier stored date first.
          "stale day at month end",
          "stale month",
          "today timed early",
          "today timed late",
          "today untimed 2",
          "today untimed 1",
        ],
        inbox: ["inbox 3", "inbox 2", "inbox 1"],
        waiting: ["waiting 2", "waiting 1", "urgent undated"],
        someday: ["someday 3", "someday 2", "someday 1"],
        stale: ["stale oldest", "stale month", "stale day at month end"],
        "future-log": [
          "today timed early",
          "today timed late",
          "today untimed 2",
          "today untimed 1",
          "month precision",
          "urgent dated",
          "urgent first",
        ],
      } as const;

      for (const view of listEntriesViewSchema.exclude(["all", "calendar"]).options) {
        await expectPagedTitles(db, { userId, view, today, expected: expected[view] });
      }
    });
  });

  it("pages through every column sort in both directions, with missing values last", async () => {
    await withRollback(async (db) => {
      const { userId, work } = await setupUser(db);
      const today = "2026-04-15";
      // Today's lookahead ends on 2026-04-22, so "bravo" is in Today for its Date only.
      const inputs: readonly CreateEntryInput[] = [
        makeInput({ title: "bravo", date: "2026-03-31", deadline: "2026-05-30" }),
        makeInput({ title: "Alpha", date: "2026-03", areaId: work.id }),
        makeInput({ title: "charlie", status: "waiting", deadline: "2026-04-20" }),
        makeInput({ title: "Delta", date: today, time: "09:00", areaId: work.id }),
        makeInput({ title: "echo", date: today, deadline: "2026-04-16" }),
      ];
      await createEntries(db, { userId, inputs });

      // Ties, which include the one shared created_at, fall back to the id in the sort direction.
      const todayExpected = {
        title: {
          asc: ["Alpha", "bravo", "charlie", "Delta", "echo"],
          desc: ["echo", "Delta", "charlie", "bravo", "Alpha"],
        },
        status: {
          asc: ["bravo", "Alpha", "Delta", "echo", "charlie"],
          desc: ["charlie", "echo", "Delta", "Alpha", "bravo"],
        },
        area: {
          asc: ["bravo", "charlie", "echo", "Alpha", "Delta"],
          desc: ["Delta", "Alpha", "echo", "charlie", "bravo"],
        },
        date: {
          asc: ["bravo", "Alpha", "Delta", "echo", "charlie"],
          desc: ["echo", "Delta", "Alpha", "bravo", "charlie"],
        },
        deadline: {
          asc: ["echo", "charlie", "bravo", "Alpha", "Delta"],
          desc: ["bravo", "charlie", "echo", "Delta", "Alpha"],
        },
      } as const;
      for (const column of entrySortColumnSchema.options) {
        for (const direction of sortDirectionSchema.options) {
          await expectPagedTitles(db, {
            userId,
            view: "today",
            today,
            sort: { column, direction },
            expected: todayExpected[column][direction],
          });
        }
      }

      // The other sortable views share the same keys but keep their own conditions.
      await createEntries(db, {
        userId,
        inputs: (["open", "waiting", "someday"] as const).flatMap((status) => [
          makeInput({ title: `${status} plain`, status }),
          makeInput({ title: `${status} due`, status, deadline: "2026-12-01", areaId: work.id }),
          makeInput({ title: `${status} Zulu`, status, deadline: "2026-11-01" }),
        ]),
      });
      for (const view of ["inbox", "waiting", "someday", "stale"] as const) {
        const all = await listEntries(db, { userId, view, today });
        const titles = all.items.map((item) => item.title).sort();
        expect(titles.length).toBeGreaterThan(1);
        for (const column of entrySortColumnSchema.options) {
          for (const direction of sortDirectionSchema.options) {
            const sort = { column, direction };
            const whole = await listEntries(db, { userId, view, today, sort });
            const pages = await collectPages(db, { userId, view, today, sort, limit: 1 });
            expect(pages.flat()).toEqual(whole.items.map((item) => item.title));
            expect(pages.flat().sort()).toEqual(titles);
          }
        }
      }
      await expectPagedTitles(db, {
        userId,
        view: "inbox",
        sort: { column: "deadline", direction: "desc" },
        expected: ["open due", "open Zulu", "open plain"],
      });
    });
  });

  it("pages a title sort past the longest title", async () => {
    await withRollback(async (db) => {
      const { userId } = await setupUser(db);
      const titles = ["\u0e01".repeat(500), "\u0e02".repeat(500)];
      await createEntries(db, { userId, inputs: titles.map((title) => makeInput({ title })) });
      const page = await listEntries(db, {
        userId,
        view: "inbox",
        sort: { column: "title", direction: "asc" },
        limit: 1,
      });
      const query = listEntriesQuerySchema.parse({
        view: "inbox",
        sort: "title",
        direction: "asc",
        cursor: page.nextCursor,
      });
      expect(query.cursor?.key[0]).toBe(titles[0]);
    });
  });

  it("brings Waiting entries into Today once their day-precision date arrives", async () => {
    await withRollback(async (db) => {
      const { userId } = await setupUser(db);
      const today = "2026-04-15";

      const inputs: readonly CreateEntryInput[] = [
        makeInput({ title: "waiting today", status: "waiting", date: today }),
        makeInput({ title: "open today", date: today }),
        makeInput({ title: "waiting today timed", status: "waiting", date: today, time: "09:00" }),
        makeInput({ title: "waiting long past", status: "waiting", date: "2026-02-10" }),
        makeInput({
          title: "waiting past note",
          type: "note",
          status: "waiting",
          date: "2026-04-14",
        }),
        makeInput({
          title: "waiting past and urgent",
          status: "waiting",
          date: "2026-04-10",
          deadline: "2026-04-16",
        }),
        makeInput({
          title: "waiting future but urgent",
          status: "waiting",
          date: "2026-05-01",
          deadline: "2026-04-20",
        }),
        makeInput({
          title: "waiting month but urgent",
          status: "waiting",
          date: "2026-05",
          deadline: "2026-04-21",
        }),
        makeInput({ title: "waiting tomorrow", status: "waiting", date: "2026-04-16" }),
        makeInput({ title: "waiting past month", status: "waiting", date: "2026-03" }),
        makeInput({ title: "waiting current month", status: "waiting", date: "2026-04" }),
        makeInput({ title: "waiting undated", status: "waiting" }),
        makeInput({ title: "someday past", status: "someday", date: "2026-04-10" }),
      ];
      await createEntries(db, { userId, inputs });

      const expected = [
        "waiting past and urgent",
        "waiting future but urgent",
        "waiting month but urgent",
        "waiting long past",
        "waiting past note",
        "waiting today timed",
        "waiting today",
        "open today",
      ];
      await expectPagedTitles(db, { userId, view: "today", today, expected });

      const { items } = await listEntries(db, { userId, view: "today", today });
      for (const item of items.filter(({ status }) => status === "waiting")) {
        expect(item, item.title).toMatchObject({ daysOverdue: null, isStale: false });
      }
      expect(await countEntries(db, { userId, today })).toEqual({ inbox: 0, stale: 0 });
    });
  });

  it("matches SQL countEntries exactly against domain computeOverdueSignals across leap-year and boundary dates", async () => {
    const matrix: readonly Pick<CreateEntryInput, "title" | "type" | "status" | "date">[] = [
      // Inbox candidates
      { title: "Undated open task", type: "task", status: "open", date: null },
      { title: "Undated open note", type: "note", status: "open", date: null },
      // Non-open undated (not inbox)
      { title: "Undated waiting", type: "task", status: "waiting", date: null },
      { title: "Undated someday", type: "task", status: "someday", date: null },
      { title: "Undated done", type: "task", status: "done", date: null },
      { title: "Undated dropped", type: "task", status: "dropped", date: null },
      // Day-precision boundary around 7 vs 8 days overdue for today = 2024-03-08 (leap year Feb 29)
      { title: "7d overdue day task", type: "task", status: "open", date: "2024-03-01" },
      { title: "8d overdue day task", type: "task", status: "open", date: "2024-02-29" },
      { title: "8d overdue day event", type: "event", status: "open", date: "2024-02-29" },
      { title: "Old overdue note", type: "note", status: "open", date: "2024-01-01" },
      { title: "Old done task", type: "task", status: "done", date: "2024-01-01" },
      { title: "Old dropped event", type: "event", status: "dropped", date: "2024-01-01" },
      // Month-precision leap-year and non-leap-year boundaries
      { title: "Leap Feb 2024 month task", type: "task", status: "open", date: "2024-02" },
      { title: "Jan 2024 month event", type: "event", status: "open", date: "2024-01" },
      { title: "Non-leap Feb 2025 month task", type: "task", status: "open", date: "2025-02" },
    ];

    const referenceDates = ["2024-03-07", "2024-03-08", "2024-03-09", "2025-03-07", "2025-03-08"];

    await withRollback(async (db) => {
      const { userId } = await setupUser(db);

      await createEntries(db, { userId, inputs: matrix.map(makeInput) });

      for (const today of referenceDates) {
        const expectedInbox = matrix.filter(
          (row) => row.status === "open" && row.date === null,
        ).length;
        const expectedStale = matrix.filter(
          (row) =>
            computeOverdueSignals({
              type: row.type,
              status: row.status,
              date: row.date,
              today,
            }).isStale,
        ).length;

        const actual = await countEntries(db, { userId, today });
        expect(actual, `counts mismatch for today=${today}`).toEqual({
          inbox: expectedInbox,
          stale: expectedStale,
        });

        const staleView = await listEntries(db, { userId, view: "stale", today });
        expect(staleView.items, `stale view mismatch for today=${today}`).toHaveLength(
          actual.stale,
        );
      }
    });
  });

  it("batchUpdateEntries updates multiple entries atomically, records new closedAt, and rolls back on errors", async () => {
    await withRollback(async (db) => {
      const { userId, work } = await setupUser(db);
      const other = await setupUser(db);

      const t1 = new Date("2026-04-15T09:00:00.000Z");
      const t2 = new Date("2026-04-15T10:00:00.000Z");
      const t3 = new Date("2026-04-15T11:00:00.000Z");

      const first = await createEntry(db, {
        userId,
        now: t1,
        input: makeInput({
          title: "First task",
          body: "Keep body",
          areaId: work.id,
          tags: ["focus"],
          deadline: "2026-04-30",
          date: "2026-04-15",
          time: "08:30",
        }),
      });
      const second = await createEntry(db, {
        userId,
        now: t1,
        input: makeInput({
          title: "Second task",
          status: "done",
          date: "2026-04-15",
        }),
      });
      const otherEntry = await createEntry(db, {
        userId: other.userId,
        now: t1,
        input: makeInput({ title: "Other user task" }),
      });

      expect(first.ok && second.ok && otherEntry.ok).toBe(true);
      if (!first.ok || !second.ok || !otherEntry.ok) {
        return;
      }
      const id1 = first.value.entry.id;
      const id2 = second.value.entry.id;
      const otherId = otherEntry.value.entry.id;
      expect(second.value.entry.closedAt).toBe(t1.toISOString());

      // Batch update: change first to waiting + new date/time; reopen second.
      const batchRes = await batchUpdateEntries(db, {
        userId,
        now: t2,
        items: [
          { id: id1, status: "waiting", date: "2026-04-20", time: "14:00" },
          { id: id2, status: "open" },
        ],
      });
      expect(batchRes.ok).toBe(true);
      if (!batchRes.ok) {
        return;
      }
      expect(batchRes.value.items).toHaveLength(2);
      expect(batchRes.value.items[0]?.status).toBe("waiting");
      expect(batchRes.value.items[0]?.date).toBe("2026-04-20");
      expect(batchRes.value.items[0]?.time).toBe("14:00");
      // Other fields stay untouched.
      expect(batchRes.value.items[0]?.body).toBe("Keep body");
      expect(batchRes.value.items[0]?.area.id).toBe(work.id);
      expect(batchRes.value.items[0]?.tags.map((tag) => tag.name)).toEqual(["focus"]);
      expect(batchRes.value.items[0]?.deadline).toBe("2026-04-30");

      expect(batchRes.value.items[1]?.status).toBe("open");
      expect(batchRes.value.items[1]?.closedAt).toBeNull();

      // Restoring Done records a new closing time.
      const restoreDone = await batchUpdateEntries(db, {
        userId,
        now: t3,
        items: [{ id: id2, status: "done" }],
      });
      expect(restoreDone.ok).toBe(true);
      if (restoreDone.ok) {
        expect(restoreDone.value.items[0]?.closedAt).toBe(t3.toISOString());
      }

      // Rollback when an item belongs to another user: first item stays unchanged.
      const crossUser = await batchUpdateEntries(db, {
        userId,
        items: [
          { id: id1, status: "dropped" },
          { id: otherId, status: "done" },
        ],
      });
      expect(crossUser).toEqual({ ok: false, error: { code: "not-found", index: 1 } });

      // Rollback when an item has invalid time without day date: first item stays unchanged.
      const invalidTime = await batchUpdateEntries(db, {
        userId,
        items: [
          { id: id1, status: "dropped" },
          { id: id2, date: "2026-05", time: "10:00" },
        ],
      });
      expect(invalidTime).toEqual({ ok: false, error: { code: "invalid-time-date", index: 1 } });

      const firstAfterFailures = await getEntry(db, { userId, entryId: id1 });
      expect(firstAfterFailures.ok).toBe(true);
      if (firstAfterFailures.ok) {
        expect(firstAfterFailures.value.status).toBe("waiting");
      }

      // Rejects empty batch, > 500 items, and duplicate ids.
      expect(await batchUpdateEntries(db, { userId, items: [] })).toEqual({
        ok: false,
        error: { code: "invalid-batch-size" },
      });
      expect(
        await batchUpdateEntries(db, {
          userId,
          items: Array.from({ length: 501 }, (_, idx) => ({
            id: `00000000-0000-0000-0000-${String(idx).padStart(12, "0")}`,
            status: "done",
          })),
        }),
      ).toEqual({
        ok: false,
        error: { code: "invalid-batch-size" },
      });
      expect(
        await batchUpdateEntries(db, {
          userId,
          items: [
            { id: id1, status: "open" },
            { id: id1, status: "done" },
          ],
        }),
      ).toEqual({ ok: false, error: { code: "duplicate-id", index: 1 } });
    });
  });

  it("lists calendar view entries across range edges, statuses, month-precision, filters, and paging", async () => {
    await withRollback(async (db) => {
      const { userId, work } = await setupUser(db);
      const start = "2026-03-30";
      const end = "2026-05-03"; // 35 days; touches 2026-03, 2026-04, 2026-05
      const t0 = new Date("2026-03-01T08:00:00.000Z");

      const orderedInputs: CreateEntryInput[] = [
        // 1. Open task on inclusive start
        makeInput({ title: "Cal start edge", date: "2026-03-30" }),
        // 2. Waiting note on inclusive end
        makeInput({
          title: "Cal end edge note",
          type: "note",
          status: "waiting",
          date: "2026-05-03",
        }),
        // 3. Open entry with date outside range, deadline inside range
        makeInput({
          title: "Cal open deadline only",
          date: "2026-05-20",
          deadline: "2026-04-15",
          areaId: work.id,
          tags: ["focus"],
        }),
        // 4. Waiting entry with month-precision date in past month touched by range (2026-03)
        makeInput({ title: "Cal past month waiting", status: "waiting", date: "2026-03" }),
        // 5. Done entry with date in range
        makeInput({ title: "Cal done dated", status: "done", date: "2026-04-10" }),
        // 6. Dropped entry with no date and deadline in range
        makeInput({
          title: "Cal dropped deadline",
          status: "dropped",
          date: null,
          deadline: "2026-04-12",
        }),
      ];

      const excludedInputs: CreateEntryInput[] = [
        // Before start
        makeInput({ title: "Cal before start", date: "2026-03-29" }),
        // After end
        makeInput({ title: "Cal after end", date: "2026-05-04" }),
        // Someday in range -> excluded
        makeInput({ title: "Cal someday", status: "someday", date: "2026-04-15" }),
        // Done with date outside range and deadline inside range -> excluded
        makeInput({
          title: "Cal done date outside",
          status: "done",
          date: "2026-05-10",
          deadline: "2026-04-15",
        }),
        // Month-precision outside touched months
        makeInput({ title: "Cal untouched month", date: "2026-02" }),
      ];

      for (let idx = 0; idx < orderedInputs.length; idx += 1) {
        const input = orderedInputs[idx];
        if (input === undefined) {
          continue;
        }
        const res = await createEntry(db, {
          userId,
          input,
          now: new Date(t0.getTime() + idx * 1000),
        });
        expect(res.ok, input.title).toBe(true);
      }
      await createEntries(db, { userId, inputs: excludedInputs });

      // Ensure deterministic createdAt order by checking exact expected titles across limits 1, 2, 3.
      await expectPagedTitles(db, {
        userId,
        view: "calendar",
        start,
        end,
        today: "2026-04-15",
        expected: orderedInputs.map((item) => item.title),
      });

      // Area + Tag filter on calendar view
      const filtered = await listEntries(db, {
        userId,
        view: "calendar",
        start,
        end,
        today: "2026-04-15",
        areaId: work.id,
      });
      expect(filtered.items.map((item) => item.title)).toEqual(["Cal open deadline only"]);
      const focusTagId = filtered.items[0]?.tags[0]?.id;
      expect(focusTagId).toBeDefined();
      if (focusTagId !== undefined) {
        const tagFiltered = await listEntries(db, {
          userId,
          view: "calendar",
          start,
          end,
          today: "2026-04-15",
          tagId: focusTagId,
        });
        expect(tagFiltered.items.map((item) => item.title)).toEqual(["Cal open deadline only"]);
      }

      // 42-day span works cleanly
      const maxSpan = await listEntries(db, {
        userId,
        view: "calendar",
        start: "2026-02-23",
        end: "2026-04-05",
      });
      expect(maxSpan.items.some((item) => item.title === "Cal start edge")).toBe(true);
    });
  });
});
