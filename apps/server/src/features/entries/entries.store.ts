import { createHash } from "node:crypto";
import type { Database } from "@housekeeping/database/connection";
import { areas, creationReceipts, entries, entryTags, tags } from "@housekeeping/database/domain";
import type { DatePrecision, EntryStatus, EntryType } from "@housekeeping/domain/entry";
import {
  addCalendarDays,
  applyEntryMergePatch,
  computeOverdueSignals,
  DEADLINE_LOOKAHEAD_DAYS,
  endOfMonth,
  formatEntryDate,
  isClosedEntryStatus,
  isDeadlineUrgent,
  isValidIsoDate,
  parseEntryDate,
  STALE_DAYS_THRESHOLD,
} from "@housekeeping/domain/entry";
import { err, ok } from "@housekeeping/domain/result";
import type { Result } from "@housekeeping/domain/result";
import type { SQL } from "drizzle-orm";
import { and, asc, eq, exists, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { isPgUniqueViolation } from "../../core/http/pg-errors.ts";
import type {
  CreateEntryInput,
  EntriesCursor,
  EntryResponse,
  ListEntriesView,
  UpdateEntryInput,
} from "./entries.schemas.ts";
import { encodeEntriesCursor, entrySchema } from "./entries.schemas.ts";

export type EntryError =
  | { code: "not-found" }
  | { code: "area-not-found" }
  | { code: "invalid-time-date" }
  | { code: "idempotency-conflict" };

interface RawEntryRow {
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
  updatedAtCursor: string;
}

type DbOrTx = Pick<Database, "select" | "insert" | "update" | "delete">;

function normalizeWallTime(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  return value.slice(0, 5);
}

function escapeLikePattern(raw: string): string {
  return raw.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

function hashCreatePayload(payload: Readonly<Record<string, unknown>>): string {
  const keys = Object.keys(payload).sort();
  const canonical: Record<string, unknown> = {};
  for (const key of keys) {
    canonical[key] = payload[key];
  }
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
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

interface SyncEntryTagsOptions {
  userId: string;
  entryId: string;
  tagNames: readonly string[];
  replace: boolean;
}

async function syncEntryTags(
  tx: DbOrTx,
  { userId, entryId, tagNames, replace }: Readonly<SyncEntryTagsOptions>,
): Promise<{ id: string; name: string }[]> {
  if (replace) {
    await tx.delete(entryTags).where(eq(entryTags.entryId, entryId));
  }

  const seen = new Set<string>();
  const uniqueNames: string[] = [];
  for (const name of tagNames) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueNames.push(name);
    }
  }

  if (uniqueNames.length === 0) {
    return [];
  }

  const lowerNames = uniqueNames.map((name) => name.toLowerCase());
  const existingRows = await tx
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(and(eq(tags.userId, userId), inArray(sql`lower(${tags.name})`, lowerNames)));

  const existingLower = new Set(existingRows.map((row) => row.name.toLowerCase()));
  const missingNames = uniqueNames.filter((name) => !existingLower.has(name.toLowerCase()));

  if (missingNames.length > 0) {
    await tx
      .insert(tags)
      .values(missingNames.map((name) => ({ userId, name })))
      .onConflictDoNothing();
  }

  const resolvedTags = await tx
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(and(eq(tags.userId, userId), inArray(sql`lower(${tags.name})`, lowerNames)))
    .orderBy(asc(sql`lower(${tags.name})`), asc(tags.id));

  if (resolvedTags.length > 0) {
    await tx
      .insert(entryTags)
      .values(resolvedTags.map((tag) => ({ entryId, tagId: tag.id })))
      .onConflictDoNothing();
  }

  return resolvedTags;
}

async function loadTagsByEntryId(
  db: DbOrTx,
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
  updatedAtCursor: sql<string>`to_char(${entries.updatedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
};

async function findEntryById(
  db: DbOrTx,
  { userId, entryId, today }: Readonly<{ userId: string; entryId: string; today?: string }>,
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

async function findUserArea(
  db: DbOrTx,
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

async function findCreationReceipt(
  db: DbOrTx,
  options: Readonly<{ userId: string; idempotencyKey: string }>,
) {
  const [receipt] = await db
    .select({
      requestHash: creationReceipts.requestHash,
      responseBody: creationReceipts.responseBody,
      location: creationReceipts.location,
    })
    .from(creationReceipts)
    .where(
      and(
        eq(creationReceipts.userId, options.userId),
        eq(creationReceipts.idempotencyKey, options.idempotencyKey),
      ),
    )
    .limit(1);
  return receipt;
}

function buildStaleEntryCondition(today: string): SQL | undefined {
  const staleCutoff = addCalendarDays(today, -(STALE_DAYS_THRESHOLD + 1));
  return and(
    inArray(entries.type, ["task", "event"]),
    or(
      and(eq(entries.datePrecision, "day"), lte(entries.dateValue, staleCutoff)),
      and(
        eq(entries.datePrecision, "month"),
        sql`((${entries.dateValue} + interval '1 month' - interval '1 day')::date) <= ${staleCutoff}::date`,
      ),
    ),
  );
}

function getEffectiveDate(row: Readonly<RawEntryRow>): string | null {
  if (row.dateValue === null) {
    return null;
  }
  return row.datePrecision === "month" ? endOfMonth(row.dateValue) : row.dateValue;
}

function createTodayComparator(today: string) {
  return function compareTodayRows(a: Readonly<RawEntryRow>, b: Readonly<RawEntryRow>): number {
    const aHasUrgentDeadline = isDeadlineUrgent({
      status: a.status,
      deadline: a.deadline,
      today,
    });
    const bHasUrgentDeadline = isDeadlineUrgent({
      status: b.status,
      deadline: b.deadline,
      today,
    });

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

async function serializeEntriesWithTags(
  db: Database,
  { rows, today }: Readonly<{ rows: readonly RawEntryRow[]; today?: string }>,
): Promise<EntryResponse[]> {
  const tagsByEntry = await loadTagsByEntryId(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => serializeEntry(row, { tags: tagsByEntry.get(row.id) ?? [], today }));
}

function buildCommonFilters(
  db: Database,
  { areaId, tagId }: Readonly<{ areaId?: string; tagId?: string }>,
): SQL[] {
  const filters: SQL[] = [];
  if (areaId !== undefined) {
    filters.push(eq(entries.areaId, areaId));
  }
  if (tagId !== undefined) {
    filters.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(entryTags)
          .where(and(eq(entryTags.entryId, entries.id), eq(entryTags.tagId, tagId))),
      ),
    );
  }
  return filters;
}

interface ListAllEntriesOptions {
  userId: string;
  today?: string;
  statuses?: readonly EntryStatus[];
  type?: EntryType;
  q?: string;
  cursor?: EntriesCursor;
  limit: number;
  commonFilters: readonly SQL[];
}

async function listAllEntries(
  db: Database,
  {
    userId,
    today,
    statuses,
    type,
    q,
    cursor,
    limit,
    commonFilters,
  }: Readonly<ListAllEntriesOptions>,
): Promise<{ items: EntryResponse[]; nextCursor: string | null }> {
  const predicates: (SQL | undefined)[] = [eq(entries.userId, userId), ...commonFilters];

  if (statuses !== undefined && statuses.length > 0) {
    predicates.push(inArray(entries.status, [...statuses]));
  }
  if (type !== undefined) {
    predicates.push(eq(entries.type, type));
  }
  const trimmedQuery = q?.trim() ?? "";
  if (trimmedQuery.length > 0) {
    const pattern = `%${escapeLikePattern(trimmedQuery)}%`;
    predicates.push(
      or(
        sql`${entries.title} ILIKE ${pattern} ESCAPE '\\'`,
        sql`${entries.body} ILIKE ${pattern} ESCAPE '\\'`,
      ),
    );
  }
  if (cursor !== undefined) {
    predicates.push(
      or(
        sql`${entries.updatedAt} < ${cursor.updatedAt}::timestamptz`,
        and(
          sql`${entries.updatedAt} = ${cursor.updatedAt}::timestamptz`,
          lt(entries.id, cursor.id),
        ),
      ),
    );
  }

  const rows = await db
    .select(entrySelect)
    .from(entries)
    .innerJoin(areas, eq(areas.id, entries.areaId))
    .where(and(...predicates))
    .orderBy(sql`${entries.updatedAt} DESC`, sql`${entries.id} DESC`)
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = hasMore ? pageRows.at(-1) : undefined;
  const nextCursor =
    lastRow === undefined
      ? null
      : encodeEntriesCursor({ updatedAt: lastRow.updatedAtCursor, id: lastRow.id });

  return {
    items: await serializeEntriesWithTags(db, { rows: pageRows, today }),
    nextCursor,
  };
}

export interface ListEntriesOptions {
  userId: string;
  view: ListEntriesView;
  today?: string;
  includeClosed?: boolean;
  statuses?: readonly EntryStatus[];
  type?: EntryType;
  areaId?: string;
  tagId?: string;
  q?: string;
  cursor?: EntriesCursor;
  limit?: number;
}

export async function listEntries(
  db: Database,
  {
    userId,
    view,
    today,
    includeClosed = false,
    statuses,
    type,
    areaId,
    tagId,
    q,
    cursor,
    limit,
  }: Readonly<ListEntriesOptions>,
): Promise<{ items: EntryResponse[]; nextCursor: string | null }> {
  const commonFilters = buildCommonFilters(db, { areaId, tagId });

  if (view === "all") {
    return listAllEntries(db, {
      userId,
      today,
      statuses,
      type,
      q,
      cursor,
      limit: limit ?? 50,
      commonFilters,
    });
  }

  const effectiveLimit = limit ?? 200;

  if (view === "inbox") {
    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(
        and(
          eq(entries.userId, userId),
          eq(entries.status, "open"),
          isNull(entries.dateValue),
          ...commonFilters,
        ),
      )
      .orderBy(sql`${entries.createdAt} DESC`, sql`${entries.id} DESC`)
      .limit(effectiveLimit);

    return {
      items: await serializeEntriesWithTags(db, { rows, today }),
      nextCursor: null,
    };
  }

  if (view === "waiting" || view === "someday") {
    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(and(eq(entries.userId, userId), eq(entries.status, view), ...commonFilters))
      .orderBy(sql`${entries.createdAt} DESC`, sql`${entries.id} DESC`)
      .limit(effectiveLimit);

    return {
      items: await serializeEntriesWithTags(db, { rows, today }),
      nextCursor: null,
    };
  }

  if (view === "future-log") {
    if (today === undefined) {
      throw new Error("today is required for the future-log view");
    }
    const currentMonthStart = `${today.slice(0, 7)}-01`;
    const allowedStatuses = includeClosed
      ? (["open", "waiting", "done", "dropped"] as const)
      : (["open", "waiting"] as const);

    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(
        and(
          eq(entries.userId, userId),
          inArray(entries.status, [...allowedStatuses]),
          gte(entries.dateValue, currentMonthStart),
          ...commonFilters,
        ),
      )
      .orderBy(
        asc(entries.dateValue),
        sql`CASE WHEN ${entries.datePrecision} = 'month' THEN 0 ELSE 1 END ASC`,
        sql`${entries.time} ASC NULLS LAST`,
        asc(entries.createdAt),
        asc(entries.id),
      )
      .limit(effectiveLimit);

    return {
      items: await serializeEntriesWithTags(db, { rows, today }),
      nextCursor: null,
    };
  }

  if (view === "stale") {
    if (today === undefined) {
      throw new Error("today is required for the stale view");
    }
    const rows = await db
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(
        and(
          eq(entries.userId, userId),
          eq(entries.status, "open"),
          buildStaleEntryCondition(today),
          ...commonFilters,
        ),
      );

    rows.sort(compareStaleRows);
    return {
      items: await serializeEntriesWithTags(db, { rows: rows.slice(0, effectiveLimit), today }),
      nextCursor: null,
    };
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
          and(
            eq(entries.status, "open"),
            inArray(entries.type, ["task", "event"]),
            eq(entries.datePrecision, "day"),
            lte(entries.dateValue, today),
          ),
          and(
            eq(entries.status, "open"),
            inArray(entries.type, ["task", "event"]),
            eq(entries.datePrecision, "month"),
            sql`((${entries.dateValue} + interval '1 month' - interval '1 day')::date) < ${today}::date`,
          ),
          and(
            eq(entries.status, "open"),
            eq(entries.type, "note"),
            eq(entries.datePrecision, "day"),
            eq(entries.dateValue, today),
          ),
          and(inArray(entries.status, ["open", "waiting"]), lte(entries.deadline, deadlineCutoff)),
        ),
        ...commonFilters,
      ),
    );

  rows.sort(createTodayComparator(today));
  return {
    items: await serializeEntriesWithTags(db, { rows: rows.slice(0, effectiveLimit), today }),
    nextCursor: null,
  };
}

export async function countEntries(
  db: Database,
  options: Readonly<{ userId: string; today: string }>,
): Promise<{ inbox: number; stale: number }> {
  const { userId, today } = options;
  const staleCondition = buildStaleEntryCondition(today);

  const [counts] = await db
    .select({
      inbox: sql<number>`count(*) filter (where ${isNull(entries.dateValue)})::int`,
      stale: sql<number>`count(*) filter (where ${staleCondition})::int`,
    })
    .from(entries)
    .where(and(eq(entries.userId, userId), eq(entries.status, "open")));

  return {
    inbox: counts?.inbox ?? 0,
    stale: counts?.stale ?? 0,
  };
}

export interface GetEntryOptions {
  userId: string;
  entryId: string;
  today?: string;
}

export async function getEntry(
  db: Database,
  options: Readonly<GetEntryOptions>,
): Promise<Result<EntryResponse, EntryError>> {
  const entry = await findEntryById(db, options);
  if (entry === null) {
    return err({ code: "not-found" });
  }
  return ok(entry);
}

export interface CreateEntryOptions {
  userId: string;
  input: Readonly<CreateEntryInput>;
  idempotencyKey?: string | null;
  now?: Date;
}

export interface CreatedEntryResult {
  entry: EntryResponse;
  location: string;
}

export async function createEntry(
  db: Database,
  { userId, input, idempotencyKey = null, now }: Readonly<CreateEntryOptions>,
): Promise<Result<CreatedEntryResult, EntryError>> {
  if (input.time !== null && (input.date === null || !isValidIsoDate(input.date))) {
    return err({ code: "invalid-time-date" });
  }

  const requestHash =
    idempotencyKey === null
      ? ""
      : hashCreatePayload({
          title: input.title,
          body: input.body,
          type: input.type,
          status: input.status,
          areaId: input.areaId ?? null,
          tags: input.tags ?? [],
          date: input.date,
          time: input.time,
          deadline: input.deadline,
        });

  if (idempotencyKey !== null) {
    const existingReceipt = await findCreationReceipt(db, { userId, idempotencyKey });
    if (existingReceipt !== undefined) {
      if (existingReceipt.requestHash !== requestHash) {
        return err({ code: "idempotency-conflict" });
      }
      return ok({
        entry: entrySchema.parse(existingReceipt.responseBody),
        location: existingReceipt.location,
      });
    }
  }

  const area = await findUserArea(db, { userId, areaId: input.areaId });
  if (area === null) {
    return err({ code: "area-not-found" });
  }

  const parsedDate = input.date === null ? null : parseEntryDate(input.date);
  const closedAt = isClosedEntryStatus(input.status) ? (now ?? new Date()) : null;

  let created: CreatedEntryResult;
  try {
    created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(entries)
        .values({
          userId,
          title: input.title,
          body: input.body,
          type: input.type,
          status: input.status,
          areaId: area.id,
          dateValue: parsedDate?.dateValue ?? null,
          datePrecision: parsedDate?.datePrecision ?? null,
          time: input.time,
          deadline: input.deadline,
          closedAt,
        })
        .returning();

      if (row === undefined) {
        throw new Error("Failed to insert entry");
      }

      const syncedTags = await syncEntryTags(tx, {
        userId,
        entryId: row.id,
        tagNames: input.tags ?? [],
        replace: false,
      });

      const entry = serializeEntry(
        {
          ...row,
          areaName: area.name,
          updatedAtCursor: row.updatedAt.toISOString(),
        },
        { tags: syncedTags },
      );

      const location = `/v1/entries/${row.id}`;
      if (idempotencyKey !== null) {
        await tx.insert(creationReceipts).values({
          userId,
          idempotencyKey,
          requestHash,
          responseStatus: 201,
          responseBody: entry,
          location,
        });
      }

      return { entry, location };
    });
  } catch (error: unknown) {
    if (idempotencyKey !== null && isPgUniqueViolation(error)) {
      const concurrentReceipt = await findCreationReceipt(db, { userId, idempotencyKey });
      if (concurrentReceipt !== undefined) {
        if (concurrentReceipt.requestHash !== requestHash) {
          return err({ code: "idempotency-conflict" });
        }
        return ok({
          entry: entrySchema.parse(concurrentReceipt.responseBody),
          location: concurrentReceipt.location,
        });
      }
    }
    throw error;
  }

  return ok(created);
}

export interface UpdateEntryOptions {
  userId: string;
  entryId: string;
  patch: Readonly<UpdateEntryInput>;
  now?: Date;
}

export async function updateEntry(
  db: Database,
  { userId, entryId, patch, now }: Readonly<UpdateEntryOptions>,
): Promise<Result<EntryResponse, EntryError>> {
  const [existing] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.id, entryId), eq(entries.userId, userId)))
    .limit(1);

  if (existing === undefined) {
    return err({ code: "not-found" });
  }

  if (patch.areaId !== undefined) {
    const targetArea = await findUserArea(db, { userId, areaId: patch.areaId });
    if (targetArea === null) {
      return err({ code: "area-not-found" });
    }
  }

  const transition = applyEntryMergePatch({
    current: {
      status: existing.status,
      dateValue: existing.dateValue,
      datePrecision: existing.datePrecision,
      time: normalizeWallTime(existing.time),
      closedAt: existing.closedAt,
    },
    patch: {
      status: patch.status,
      date: patch.date,
      time: patch.time,
    },
    now: now ?? new Date(),
  });

  if (!transition.ok) {
    return err(transition.error);
  }

  const updated = await db.transaction(async (tx) => {
    await tx
      .update(entries)
      .set({
        title: patch.title ?? existing.title,
        body: patch.body ?? existing.body,
        type: patch.type ?? existing.type,
        status: transition.value.status,
        areaId: patch.areaId ?? existing.areaId,
        dateValue: transition.value.dateValue,
        datePrecision: transition.value.datePrecision,
        time: transition.value.time,
        deadline: patch.deadline === undefined ? existing.deadline : patch.deadline,
        closedAt: transition.value.closedAt,
        updatedAt: now ?? new Date(),
      })
      .where(and(eq(entries.id, entryId), eq(entries.userId, userId)));

    if (patch.tags !== undefined) {
      await syncEntryTags(tx, {
        userId,
        entryId,
        tagNames: patch.tags,
        replace: true,
      });
    }

    return findEntryById(tx, { userId, entryId });
  });

  if (updated === null) {
    return err({ code: "not-found" });
  }
  return ok(updated);
}

export interface DeleteEntryOptions {
  userId: string;
  entryId: string;
}

export async function deleteEntry(
  db: Database,
  { userId, entryId }: Readonly<DeleteEntryOptions>,
): Promise<Result<void, EntryError>> {
  const deleted = await db
    .delete(entries)
    .where(and(eq(entries.id, entryId), eq(entries.userId, userId)))
    .returning({ id: entries.id });

  if (deleted.length === 0) {
    return err({ code: "not-found" });
  }
  return ok(undefined);
}
