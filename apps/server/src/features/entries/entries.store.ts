import { createHash } from "node:crypto";
import type { Database } from "@housekeeping/database/connection";
import { areas, creationReceipts, entries, entryTags, tags } from "@housekeeping/database/domain";
import { getCalendarRangeMonths } from "@housekeeping/domain/calendar";
import type { DatePrecision, EntryStatus, EntryType } from "@housekeeping/domain/entry";
import {
  addCalendarDays,
  applyEntryMergePatch,
  computeOverdueSignals,
  DEADLINE_LOOKAHEAD_DAYS,
  formatEntryDate,
  isClosedEntryStatus,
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
  BatchUpdateEntriesResponse,
  BatchUpdateEntryItem,
  CreateEntryInput,
  EntriesCursor,
  EntryColumnSort,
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

export type BatchEntryError =
  | { code: "not-found"; index: number }
  | { code: "invalid-time-date"; index: number }
  | { code: "invalid-batch-size" }
  | { code: "duplicate-id"; index: number };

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
}

type DbOrTx = Pick<Database, "select" | "insert" | "update" | "delete">;

function normalizeWallTime(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  return value.slice(0, 5);
}

function escapeLikePattern(raw: string): string {
  return raw
    .replaceAll("\\", String.raw`\\`)
    .replaceAll("%", String.raw`\%`)
    .replaceAll("_", String.raw`\_`);
}

function hashCreatePayload(payload: Readonly<Record<string, unknown>>): string {
  // Code-unit order, not localeCompare: the stored hash must not depend on the locale.
  const keys = Object.keys(payload).sort((a, b) => (a < b ? -1 : 1));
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

function replayOrConflict(
  receipt: Readonly<{ requestHash: string; responseBody: unknown; location: string }>,
  requestHash: string,
): Result<CreatedEntryResult, EntryError> {
  if (receipt.requestHash !== requestHash) {
    return err({ code: "idempotency-conflict" });
  }
  return ok({
    entry: entrySchema.parse(receipt.responseBody),
    location: receipt.location,
  });
}

const endOfEntryMonth = sql`((${entries.dateValue} + interval '1 month' - interval '1 day')::date)`;

function buildStaleEntryCondition(today: string): SQL | undefined {
  const staleCutoff = addCalendarDays(today, -(STALE_DAYS_THRESHOLD + 1));
  return and(
    inArray(entries.type, ["task", "event"]),
    or(
      and(eq(entries.datePrecision, "day"), lte(entries.dateValue, staleCutoff)),
      and(eq(entries.datePrecision, "month"), sql`${endOfEntryMonth} <= ${staleCutoff}::date`),
    ),
  );
}

interface SortKeyPart {
  expression: SQL;
  type: "date" | "int" | "text" | "time" | "timestamptz" | "uuid";
}

/**
 * A total order over a view's rows. Keyset paging compares whole keys as
 * Postgres rows, so every part must be non-null and sort in one direction.
 */
interface EntriesSort {
  key: readonly SortKeyPart[];
  direction: "asc" | "desc";
}

const createdAtKey: SortKeyPart = { expression: sql`${entries.createdAt}`, type: "timestamptz" };
const updatedAtKey: SortKeyPart = { expression: sql`${entries.updatedAt}`, type: "timestamptz" };
const closedAtKey: SortKeyPart = { expression: sql`${entries.closedAt}`, type: "timestamptz" };
const idKey: SortKeyPart = { expression: sql`${entries.id}`, type: "uuid" };
const dateValueKey: SortKeyPart = { expression: sql`${entries.dateValue}`, type: "date" };
// Untimed entries sort last: 24:00 is later than any wall time an Entry accepts.
const timeKey: SortKeyPart = {
  expression: sql`coalesce(${entries.time}, '24:00'::time)`,
  type: "time",
};
const effectiveDate = sql`CASE WHEN ${entries.datePrecision} = 'month' THEN ${endOfEntryMonth} ELSE ${entries.dateValue} END`;

function buildColumnSort({ column, direction }: Readonly<EntryColumnSort>): EntriesSort {
  // The whole key flips with the direction, so the stand-in for a missing date flips too.
  const missingDate = direction === "asc" ? sql`'infinity'::date` : sql`'-infinity'::date`;
  const columnKeys: Record<EntryColumnSort["column"], readonly SortKeyPart[]> = {
    title: [{ expression: sql`lower(${entries.title})`, type: "text" }],
    status: [{ expression: sql`${entries.status}`, type: "text" }],
    area: [{ expression: sql`lower(${areas.name})`, type: "text" }],
    date: [{ expression: sql`coalesce(${effectiveDate}, ${missingDate})`, type: "date" }, timeKey],
    deadline: [{ expression: sql`coalesce(${entries.deadline}, ${missingDate})`, type: "date" }],
  };
  return { key: [...columnKeys[column], createdAtKey, idKey], direction };
}

function toCursorText({ expression, type }: Readonly<SortKeyPart>): SQL {
  return type === "timestamptz"
    ? sql`to_char(${expression} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`
    : sql`${expression}::text`;
}

function joinSql(parts: readonly SQL[]): SQL {
  return sql.join([...parts], sql`, `);
}

function buildCursorCondition(
  { key, direction }: Readonly<EntriesSort>,
  cursor: Readonly<EntriesCursor>,
): SQL {
  const columns = joinSql(key.map((part) => part.expression));
  const values = joinSql(
    key.map((part, index) => sql`${cursor.key[index]}::${sql.raw(part.type)}`),
  );
  return sql`(${columns}) ${sql.raw(direction === "asc" ? ">" : "<")} (${values})`;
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

export interface ListEntriesOptions {
  userId: string;
  view: ListEntriesView;
  today?: string;
  start?: string;
  end?: string;
  includeClosed?: boolean;
  statuses?: readonly EntryStatus[];
  type?: EntryType;
  areaId?: string;
  tagId?: string;
  q?: string;
  closedFrom?: Date;
  closedBefore?: Date;
  /** Replaces the view's default order. */
  sort?: EntryColumnSort;
  cursor?: EntriesCursor;
  limit?: number;
}

type ViewQueryOptions = Omit<
  ListEntriesOptions,
  "userId" | "areaId" | "tagId" | "sort" | "cursor" | "limit"
>;

interface ViewQuery {
  condition: SQL | undefined;
  sort: EntriesSort;
  defaultLimit: number;
}

const FLAT_VIEW_LIMIT = 200;

const newestFirst: EntriesSort = { key: [createdAtKey, idKey], direction: "desc" };

function buildAllCondition({
  statuses,
  type,
  q,
  closedFrom,
  closedBefore,
}: Readonly<Pick<ListEntriesOptions, "statuses" | "type" | "q" | "closedFrom" | "closedBefore">>):
  | SQL
  | undefined {
  const predicates: (SQL | undefined)[] = [];
  if (statuses !== undefined && statuses.length > 0) {
    predicates.push(inArray(entries.status, [...statuses]));
  }
  if (type !== undefined) {
    predicates.push(eq(entries.type, type));
  }
  if (closedFrom !== undefined) {
    predicates.push(gte(entries.closedAt, closedFrom));
  }
  if (closedBefore !== undefined) {
    predicates.push(lt(entries.closedAt, closedBefore));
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
  return and(...predicates);
}

function buildTodayQuery(today: string): ViewQuery {
  const deadlineCutoff = addCalendarDays(today, DEADLINE_LOOKAHEAD_DAYS);
  return {
    condition: or(
      and(
        or(
          eq(entries.status, "waiting"),
          and(eq(entries.status, "open"), inArray(entries.type, ["task", "event"])),
        ),
        eq(entries.datePrecision, "day"),
        lte(entries.dateValue, today),
      ),
      and(
        eq(entries.status, "open"),
        inArray(entries.type, ["task", "event"]),
        eq(entries.datePrecision, "month"),
        sql`${endOfEntryMonth} < ${today}::date`,
      ),
      and(
        eq(entries.status, "open"),
        eq(entries.type, "note"),
        eq(entries.datePrecision, "day"),
        eq(entries.dateValue, today),
      ),
      and(inArray(entries.status, ["open", "waiting"]), lte(entries.deadline, deadlineCutoff)),
    ),
    sort: {
      key: [
        // Urgent deadlines lead, soonest first; everything else ties at infinity.
        {
          expression: sql`CASE WHEN ${entries.deadline} <= ${deadlineCutoff}::date THEN ${entries.deadline} ELSE 'infinity'::date END`,
          type: "date",
        },
        { expression: sql`coalesce(${effectiveDate}, 'infinity'::date)`, type: "date" },
        timeKey,
        createdAtKey,
        idKey,
      ],
      direction: "asc",
    },
    defaultLimit: FLAT_VIEW_LIMIT,
  };
}

function requireToday(view: ListEntriesView, today: string | undefined): string {
  if (today === undefined) {
    throw new Error(`today is required for the ${view} view`);
  }
  return today;
}

function buildCalendarQuery(start: string | undefined, end: string | undefined): ViewQuery {
  if (start === undefined || end === undefined) {
    throw new Error("start and end are required for the calendar view");
  }
  const touchedMonthStarts = getCalendarRangeMonths(start, end).map((month) => `${month}-01`);
  const dayDateInRange = and(
    eq(entries.datePrecision, "day"),
    gte(entries.dateValue, start),
    lte(entries.dateValue, end),
  );
  const monthDateInTouched = and(
    eq(entries.datePrecision, "month"),
    inArray(entries.dateValue, touchedMonthStarts),
  );
  const deadlineInRange = and(gte(entries.deadline, start), lte(entries.deadline, end));

  return {
    condition: or(
      and(
        inArray(entries.status, ["open", "waiting"]),
        or(dayDateInRange, monthDateInTouched, deadlineInRange),
      ),
      and(
        inArray(entries.status, ["done", "dropped"]),
        or(dayDateInRange, monthDateInTouched, and(isNull(entries.dateValue), deadlineInRange)),
      ),
    ),
    sort: { key: [createdAtKey, idKey], direction: "asc" },
    defaultLimit: 500,
  };
}

function buildViewQuery({
  view,
  today,
  start,
  end,
  includeClosed = false,
  ...allFilters
}: Readonly<ViewQueryOptions>): ViewQuery {
  switch (view) {
    case "all": {
      const isClosedRange =
        allFilters.closedFrom !== undefined || allFilters.closedBefore !== undefined;
      return {
        condition: buildAllCondition(allFilters),
        sort: { key: [isClosedRange ? closedAtKey : updatedAtKey, idKey], direction: "desc" },
        defaultLimit: 50,
      };
    }
    case "inbox":
      return {
        condition: and(eq(entries.status, "open"), isNull(entries.dateValue)),
        sort: newestFirst,
        defaultLimit: FLAT_VIEW_LIMIT,
      };
    case "waiting":
    case "someday":
      return {
        condition: eq(entries.status, view),
        sort: newestFirst,
        defaultLimit: FLAT_VIEW_LIMIT,
      };
    case "future-log":
      return {
        condition: and(
          inArray(
            entries.status,
            includeClosed ? ["open", "waiting", "done", "dropped"] : ["open", "waiting"],
          ),
          gte(entries.dateValue, `${requireToday(view, today).slice(0, 7)}-01`),
        ),
        sort: {
          key: [
            dateValueKey,
            {
              expression: sql`CASE WHEN ${entries.datePrecision} = 'month' THEN 0 ELSE 1 END`,
              type: "int",
            },
            timeKey,
            createdAtKey,
            idKey,
          ],
          direction: "asc",
        },
        defaultLimit: 500,
      };
    case "stale":
      return {
        condition: and(
          eq(entries.status, "open"),
          buildStaleEntryCondition(requireToday(view, today)),
        ),
        sort: {
          key: [{ expression: effectiveDate, type: "date" }, dateValueKey, createdAtKey, idKey],
          direction: "asc",
        },
        defaultLimit: FLAT_VIEW_LIMIT,
      };
    case "today":
      return buildTodayQuery(requireToday(view, today));
    case "calendar":
      return buildCalendarQuery(start, end);
  }
}

export async function listEntries(
  db: Database,
  {
    userId,
    areaId,
    tagId,
    sort: columnSort,
    cursor,
    limit,
    ...viewOptions
  }: Readonly<ListEntriesOptions>,
): Promise<{ items: EntryResponse[]; nextCursor: string | null }> {
  const { view, today } = viewOptions;
  const { condition, sort: defaultSort, defaultLimit } = buildViewQuery(viewOptions);
  const sort = columnSort === undefined ? defaultSort : buildColumnSort(columnSort);
  const effectiveLimit = limit ?? defaultLimit;

  const rows = await db
    .select({
      ...entrySelect,
      cursorKey: sql<string[]>`ARRAY[${joinSql(sort.key.map(toCursorText))}]`,
    })
    .from(entries)
    .innerJoin(areas, eq(areas.id, entries.areaId))
    .where(
      and(
        eq(entries.userId, userId),
        condition,
        ...buildCommonFilters(db, { areaId, tagId }),
        cursor === undefined ? undefined : buildCursorCondition(sort, cursor),
      ),
    )
    .orderBy(...sort.key.map(({ expression }) => sql`${expression} ${sql.raw(sort.direction)}`))
    .limit(effectiveLimit + 1);

  const pageRows = rows.slice(0, effectiveLimit);
  const lastRow = rows.length > effectiveLimit ? pageRows.at(-1) : undefined;

  return {
    items: await serializeEntriesWithTags(db, { rows: pageRows, today }),
    nextCursor:
      lastRow === undefined
        ? null
        : encodeEntriesCursor({ view, sort: columnSort, key: lastRow.cursorKey }),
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

/** The answer to a create whose key was already used, or `undefined` for a new one. */
async function findReplay(
  db: Database,
  {
    userId,
    idempotencyKey,
    requestHash,
  }: Readonly<{ userId: string; idempotencyKey: string | null; requestHash: string }>,
): Promise<Result<CreatedEntryResult, EntryError> | undefined> {
  if (idempotencyKey === null) {
    return undefined;
  }
  const receipt = await findCreationReceipt(db, { userId, idempotencyKey });
  return receipt === undefined ? undefined : replayOrConflict(receipt, requestHash);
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

  const replay = await findReplay(db, { userId, idempotencyKey, requestHash });
  if (replay !== undefined) {
    return replay;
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
    const concurrentReplay = isPgUniqueViolation(error)
      ? await findReplay(db, { userId, idempotencyKey, requestHash })
      : undefined;
    if (concurrentReplay !== undefined) {
      return concurrentReplay;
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

export interface BatchUpdateEntriesOptions {
  userId: string;
  items: readonly BatchUpdateEntryItem[];
  now?: Date;
}

export async function batchUpdateEntries(
  db: Database,
  { userId, items, now }: Readonly<BatchUpdateEntriesOptions>,
): Promise<Result<BatchUpdateEntriesResponse, BatchEntryError>> {
  if (items.length < 1 || items.length > 500) {
    return err({ code: "invalid-batch-size" });
  }

  const seen = new Set<string>();
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (item === undefined) {
      continue;
    }
    if (seen.has(item.id)) {
      return err({ code: "duplicate-id", index });
    }
    seen.add(item.id);
  }

  const timestamp = now ?? new Date();
  const ids = items.map((item) => item.id);

  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(entries)
      .where(and(eq(entries.userId, userId), inArray(entries.id, ids)));

    const existingById = new Map(existingRows.map((row) => [row.id, row]));
    const plannedUpdates: {
      id: string;
      status: EntryStatus;
      dateValue: string | null;
      datePrecision: DatePrecision | null;
      time: string | null;
      closedAt: Date | null;
    }[] = [];

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (item === undefined) {
        continue;
      }
      const existing = existingById.get(item.id);
      if (existing === undefined) {
        return err({ code: "not-found", index });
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
          status: item.status,
          date: item.date,
          time: item.time,
        },
        now: timestamp,
      });
      if (!transition.ok) {
        return err({ code: "invalid-time-date", index });
      }
      plannedUpdates.push({
        id: item.id,
        ...transition.value,
      });
    }

    await Promise.all(
      plannedUpdates.map((update) =>
        tx
          .update(entries)
          .set({
            status: update.status,
            dateValue: update.dateValue,
            datePrecision: update.datePrecision,
            time: update.time,
            closedAt: update.closedAt,
            updatedAt: timestamp,
          })
          .where(and(eq(entries.id, update.id), eq(entries.userId, userId))),
      ),
    );

    const updatedRows = await tx
      .select(entrySelect)
      .from(entries)
      .innerJoin(areas, eq(areas.id, entries.areaId))
      .where(and(eq(entries.userId, userId), inArray(entries.id, ids)));

    const serialized = await serializeEntriesWithTags(tx, { rows: updatedRows });
    const serializedById = new Map(serialized.map((entry) => [entry.id, entry]));
    const ordered: EntryResponse[] = [];
    for (const item of items) {
      const entry = serializedById.get(item.id);
      if (entry === undefined) {
        return err({ code: "not-found", index: 0 });
      }
      ordered.push(entry);
    }

    return ok({ items: ordered });
  });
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
