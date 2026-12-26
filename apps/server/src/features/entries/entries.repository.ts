import type { Database } from "@housekeeping/database/connection";
import { areas, entries, entryTags, tags } from "@housekeeping/database/domain";
import type { DatePrecision, EntryStatus, EntryType } from "@housekeeping/domain/entry";
import {
  addCalendarDays,
  computeOverdueSignals,
  endOfMonth,
  formatEntryDate,
  STALE_DAYS_THRESHOLD,
} from "@housekeeping/domain/entry";
import { and, asc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import type { EntryResponse, ListEntriesView } from "./entries.schemas.ts";

export interface RawEntryRow {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: EntryType;
  status: EntryStatus;
  areaId: string;
  areaName: string;
  dateValue: string | null;
  datePrecision: DatePrecision | null;
  time: string | null;
  deadline: string | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function normalizeWallTime(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  return value.slice(0, 5);
}

function serializeEntry(
  row: Readonly<RawEntryRow>,
  options: Readonly<{ tags: { id: string; name: string }[]; today?: string }>,
): EntryResponse {
  const date = formatEntryDate(row.dateValue, row.datePrecision);
  const overdue =
    options.today === undefined
      ? { daysOverdue: null, isStale: false }
      : computeOverdueSignals({
          type: row.type,
          status: row.status,
          date,
          today: options.today,
        });

  return {
    id: row.id,
    title: row.title,
    body: row.body,
    type: row.type,
    status: row.status,
    area: { id: row.areaId, name: row.areaName },
    tags: options.tags,
    date,
    time: normalizeWallTime(row.time),
    deadline: row.deadline,
    daysOverdue: overdue.daysOverdue,
    isStale: overdue.isStale,
    closedAt: row.closedAt === null ? null : row.closedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function loadTagsByEntryId(
  db: Database,
  entryIds: readonly string[],
): Promise<Map<string, { id: string; name: string }[]>> {
  const byEntry = new Map<string, { id: string; name: string }[]>();
  if (entryIds.length === 0) {
    return byEntry;
  }
  const rows = await db
    .select({
      entryId: entryTags.entryId,
      tagId: tags.id,
      tagName: tags.name,
    })
    .from(entryTags)
    .innerJoin(tags, eq(tags.id, entryTags.tagId))
    .where(inArray(entryTags.entryId, [...entryIds]))
    .orderBy(asc(sql`lower(${tags.name})`), asc(tags.id));

  for (const row of rows) {
    const list = byEntry.get(row.entryId) ?? [];
    list.push({ id: row.tagId, name: row.tagName });
    byEntry.set(row.entryId, list);
  }
  return byEntry;
}

const entrySelect = {
  id: entries.id,
  userId: entries.userId,
  title: entries.title,
  body: entries.body,
  type: entries.type,
  status: entries.status,
  areaId: entries.areaId,
  areaName: areas.name,
  dateValue: entries.dateValue,
  datePrecision: entries.datePrecision,
  time: entries.time,
  deadline: entries.deadline,
  closedAt: entries.closedAt,
  createdAt: entries.createdAt,
  updatedAt: entries.updatedAt,
};

export interface FindEntryOptions {
  userId: string;
  entryId: string;
  today?: string;
}

export async function findEntryById(
  db: Database,
  { userId, entryId, today }: Readonly<FindEntryOptions>,
): Promise<EntryResponse | null> {
  const [row] = await db
    .select(entrySelect)
    .from(entries)
    .innerJoin(areas, eq(areas.id, entries.areaId))
    .where(and(eq(entries.id, entryId), eq(entries.userId, userId)))
    .limit(1);

  if (row === undefined) {
    return null;
  }
  const tagsByEntry = await loadTagsByEntryId(db, [row.id]);
  return serializeEntry(row, { tags: tagsByEntry.get(row.id) ?? [], today });
}

export interface ListEntriesOptions {
  userId: string;
  view: ListEntriesView;
  today?: string;
  includeClosed?: boolean;
  limit: number;
}

const DEADLINE_LOOKAHEAD_DAYS = 7;

function getEffectiveDate(row: Readonly<RawEntryRow>): string | null {
  if (row.dateValue === null) {
    return null;
  }
  return row.datePrecision === "month" ? endOfMonth(row.dateValue) : row.dateValue;
}

function createTodayComparator(today: string) {
  const deadlineCutoff = addCalendarDays(today, DEADLINE_LOOKAHEAD_DAYS);

  return function compareTodayRows(a: Readonly<RawEntryRow>, b: Readonly<RawEntryRow>): number {
    const aHasUrgentDeadline =
      a.deadline !== null &&
      a.deadline <= deadlineCutoff &&
      (a.status === "open" || a.status === "waiting");
    const bHasUrgentDeadline =
      b.deadline !== null &&
      b.deadline <= deadlineCutoff &&
      (b.status === "open" || b.status === "waiting");

    if (aHasUrgentDeadline && !bHasUrgentDeadline) {
      return -1;
    }
    if (!aHasUrgentDeadline && bHasUrgentDeadline) {
      return 1;
    }
    if (aHasUrgentDeadline && bHasUrgentDeadline && a.deadline !== b.deadline) {
      return (a.deadline ?? "").localeCompare(b.deadline ?? "");
    }

    const aDate = getEffectiveDate(a);
    const bDate = getEffectiveDate(b);

    if (aDate !== null && bDate !== null && aDate !== bDate) {
      return aDate.localeCompare(bDate);
    }
    if (aDate !== null && bDate === null) {
      return -1;
    }
    if (aDate === null && bDate !== null) {
      return 1;
    }

    const aTime = normalizeWallTime(a.time);
    const bTime = normalizeWallTime(b.time);
    if (aTime !== null && bTime === null) {
      return -1;
    }
    if (aTime === null && bTime !== null) {
      return 1;
    }
    if (aTime !== null && bTime !== null && aTime !== bTime) {
      return aTime.localeCompare(bTime);
    }

    const createdDiff = a.createdAt.getTime() - b.createdAt.getTime();
    if (createdDiff !== 0) {
      return createdDiff;
    }
    return a.id.localeCompare(b.id);
  };
}

function compareStaleRows(a: Readonly<RawEntryRow>, b: Readonly<RawEntryRow>) {
  const aEffective = getEffectiveDate(a) ?? "";
  const bEffective = getEffectiveDate(b) ?? "";
  if (aEffective !== bEffective) {
    return aEffective.localeCompare(bEffective);
  }
  const aDate = a.dateValue ?? "";
  const bDate = b.dateValue ?? "";
  if (aDate !== bDate) {
    return aDate.localeCompare(bDate);
  }
  const createdDiff = a.createdAt.getTime() - b.createdAt.getTime();
  if (createdDiff !== 0) {
    return createdDiff;
  }
  return a.id.localeCompare(b.id);
}

export async function listEntriesForView(
  db: Database,
  { userId, view, today, includeClosed = false, limit }: Readonly<ListEntriesOptions>,
): Promise<EntryResponse[]> {
  if (view === "inbox") {
    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(and(eq(entries.userId, userId), eq(entries.status, "open"), isNull(entries.dateValue)))
      .orderBy(sql`${entries.createdAt} DESC`, sql`${entries.id} DESC`)
      .limit(limit);

    const tagsByEntry = await loadTagsByEntryId(
      db,
      rows.map((row) => row.id),
    );
    return rows.map((row) => serializeEntry(row, { tags: tagsByEntry.get(row.id) ?? [], today }));
  }

  if (view === "waiting" || view === "someday") {
    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(and(eq(entries.userId, userId), eq(entries.status, view)))
      .orderBy(sql`${entries.createdAt} DESC`, sql`${entries.id} DESC`)
      .limit(limit);

    const tagsByEntry = await loadTagsByEntryId(
      db,
      rows.map((row) => row.id),
    );
    return rows.map((row) => serializeEntry(row, { tags: tagsByEntry.get(row.id) ?? [], today }));
  }

  if (view === "future-log") {
    if (today === undefined) {
      throw new Error("today is required for the future-log view");
    }
    const currentMonthStart = `${today.slice(0, 7)}-01`;
    const allowedStatuses: EntryStatus[] = includeClosed
      ? ["open", "waiting", "done", "dropped"]
      : ["open", "waiting"];

    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(
        and(
          eq(entries.userId, userId),
          inArray(entries.status, allowedStatuses),
          gte(entries.dateValue, currentMonthStart),
        ),
      )
      .orderBy(
        asc(entries.dateValue),
        sql`CASE WHEN ${entries.datePrecision} = 'month' THEN 0 ELSE 1 END ASC`,
        sql`${entries.time} ASC NULLS LAST`,
        asc(entries.createdAt),
        asc(entries.id),
      )
      .limit(limit);

    const tagsByEntry = await loadTagsByEntryId(
      db,
      rows.map((row) => row.id),
    );
    return rows.map((row) => serializeEntry(row, { tags: tagsByEntry.get(row.id) ?? [], today }));
  }

  if (view === "stale") {
    if (today === undefined) {
      throw new Error("today is required for the stale view");
    }
    const staleCutoff = addCalendarDays(today, -(STALE_DAYS_THRESHOLD + 1));
    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(
        and(
          eq(entries.userId, userId),
          eq(entries.status, "open"),
          inArray(entries.type, ["task", "event"]),
          or(
            and(eq(entries.datePrecision, "day"), lte(entries.dateValue, staleCutoff)),
            and(
              eq(entries.datePrecision, "month"),
              sql`((${entries.dateValue} + interval '1 month' - interval '1 day')::date) <= ${staleCutoff}::date`,
            ),
          ),
        ),
      );

    rows.sort(compareStaleRows);
    const sliced = rows.slice(0, limit);
    const tagsByEntry = await loadTagsByEntryId(
      db,
      sliced.map((row) => row.id),
    );
    return sliced.map((row) => serializeEntry(row, { tags: tagsByEntry.get(row.id) ?? [], today }));
  }

  if (today === undefined) {
    throw new Error("today is required for the today view");
  }
  const deadlineCutoff = addCalendarDays(today, DEADLINE_LOOKAHEAD_DAYS);
  const rows = await db
    .select(entrySelect)
    .from(entries)
    .innerJoin(areas, eq(areas.id, entries.areaId))
    .where(
      and(
        eq(entries.userId, userId),
        or(
          // Open Task or Event with day date <= today
          and(
            eq(entries.status, "open"),
            inArray(entries.type, ["task", "event"]),
            eq(entries.datePrecision, "day"),
            lte(entries.dateValue, today),
          ),
          // Open Task or Event with month date whose end-of-month < today
          and(
            eq(entries.status, "open"),
            inArray(entries.type, ["task", "event"]),
            eq(entries.datePrecision, "month"),
            sql`((${entries.dateValue} + interval '1 month' - interval '1 day')::date) < ${today}::date`,
          ),
          // Open Note dated strictly today (no rollover)
          and(
            eq(entries.status, "open"),
            eq(entries.type, "note"),
            eq(entries.datePrecision, "day"),
            eq(entries.dateValue, today),
          ),
          // Open or Waiting entry with a deadline within 7 days
          and(inArray(entries.status, ["open", "waiting"]), lte(entries.deadline, deadlineCutoff)),
        ),
      ),
    );

  rows.sort(createTodayComparator(today));
  const sliced = rows.slice(0, limit);
  const tagsByEntry = await loadTagsByEntryId(
    db,
    sliced.map((row) => row.id),
  );
  return sliced.map((row) => serializeEntry(row, { tags: tagsByEntry.get(row.id) ?? [], today }));
}

export async function countEntries(
  db: Database,
  options: Readonly<{ userId: string; today: string }>,
): Promise<{ inbox: number; stale: number }> {
  const { userId, today } = options;
  const rows = await db
    .select({
      type: entries.type,
      status: entries.status,
      dateValue: entries.dateValue,
      datePrecision: entries.datePrecision,
    })
    .from(entries)
    .where(and(eq(entries.userId, userId), eq(entries.status, "open")));

  let inbox = 0;
  let stale = 0;
  for (const row of rows) {
    if (row.dateValue === null) {
      inbox += 1;
      continue;
    }
    const date = formatEntryDate(row.dateValue, row.datePrecision);
    if (computeOverdueSignals({ type: row.type, status: row.status, date, today }).isStale) {
      stale += 1;
    }
  }
  return { inbox, stale };
}

export async function findUserArea(
  db: Database,
  options: Readonly<{ userId: string; areaId?: string }>,
): Promise<{ id: string; name: string } | null> {
  const condition =
    options.areaId === undefined
      ? and(eq(areas.userId, options.userId), eq(areas.isProtected, true))
      : and(eq(areas.userId, options.userId), eq(areas.id, options.areaId));

  const [area] = await db
    .select({ id: areas.id, name: areas.name })
    .from(areas)
    .where(condition)
    .limit(1);
  return area ?? null;
}
