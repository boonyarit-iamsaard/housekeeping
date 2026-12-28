import { CALENDAR_MAX_RANGE_DAYS } from "@housekeeping/domain/calendar";
import {
  diffCalendarDays,
  ENTRY_STATUSES,
  ENTRY_TYPES,
  isValidIsoDate,
  isValidIsoMonth,
  isValidWallTime,
} from "@housekeeping/domain/entry";
import type { EntryStatus } from "@housekeeping/domain/entry";
import * as z from "zod";
import { trimmedNameSchema } from "../../core/http/common-schemas.ts";

export const entryTypeSchema = z.enum(ENTRY_TYPES).meta({ id: "EntryType" });
export const entryStatusSchema = z.enum(ENTRY_STATUSES).meta({ id: "EntryStatus" });

export const entryAreaRefSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
  })
  .meta({ id: "EntryAreaRef" });

export const entryTagRefSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
  })
  .meta({ id: "EntryTagRef" });

export const entrySchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    body: z.string(),
    type: entryTypeSchema,
    status: entryStatusSchema,
    area: entryAreaRefSchema,
    tags: z.array(entryTagRefSchema),
    date: z.string().nullable(),
    time: z.string().nullable(),
    deadline: z.string().nullable(),
    daysOverdue: z.number().int().min(0).nullable(),
    isStale: z.boolean(),
    closedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "Entry" });

export const entryListResponseSchema = z
  .object({
    items: z.array(entrySchema),
    nextCursor: z.string().nullable(),
  })
  .meta({ id: "EntryListResponse" });

export const entryCountsResponseSchema = z
  .object({
    inbox: z.number().int().min(0),
    stale: z.number().int().min(0),
  })
  .meta({ id: "EntryCountsResponse" });

export const entryIdParamSchema = z.object({
  id: z.uuid(),
});

const isoDateStringSchema = z
  .string()
  .refine(isValidIsoDate, { error: "Expected YYYY-MM-DD", params: { code: "invalid-date" } });

const entryDateStringSchema = z
  .string()
  .refine((value) => isValidIsoDate(value) || isValidIsoMonth(value), {
    error: "Expected YYYY-MM-DD or YYYY-MM",
    params: { code: "invalid-date" },
  });

const wallTimeStringSchema = z
  .string()
  .refine(isValidWallTime, { error: "Expected HH:mm", params: { code: "invalid-time" } });

const trimmedTitleSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(500));

const bodySchema = z.string().max(50_000);

const booleanQuerySchema = z.enum(["true", "false"]).transform((value) => value === "true");

const ACTIVE_STATUSES: readonly EntryStatus[] = ["open", "waiting", "someday"];
const validStatusSet = new Set<string>(ENTRY_STATUSES);

export function parseStatusFilter(raw: string): EntryStatus[] | null {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed === "active") {
    return [...ACTIVE_STATUSES];
  }
  const tokens = trimmed.split(",").map((part) => part.trim());
  const statuses: EntryStatus[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    if (!validStatusSet.has(token)) {
      return null;
    }
    if (!seen.has(token)) {
      seen.add(token);
      for (const candidate of ENTRY_STATUSES) {
        if (candidate === token) {
          statuses.push(candidate);
          break;
        }
      }
    }
  }
  return statuses.length > 0 ? statuses : null;
}

export const listEntriesViewSchema = z.enum([
  "today",
  "inbox",
  "waiting",
  "someday",
  "stale",
  "calendar",
  "future-log",
  "all",
]);
export type ListEntriesView = z.infer<typeof listEntriesViewSchema>;

const sortableViews: ReadonlySet<ListEntriesView> = new Set([
  "today",
  "inbox",
  "waiting",
  "someday",
  "stale",
]);

export const entrySortColumnSchema = z.enum(["title", "status", "area", "date", "deadline"]);
export const sortDirectionSchema = z.enum(["asc", "desc"]);

const entryColumnSortSchema = z.object({
  column: entrySortColumnSchema,
  direction: sortDirectionSchema,
});
export type EntryColumnSort = z.infer<typeof entryColumnSortSchema>;

/**
 * Where a page of `view` ended: the last row's sort key, most significant part
 * first. `sort` is absent when the page used the view's default order.
 */
export interface EntriesCursor {
  view: ListEntriesView;
  sort?: EntryColumnSort;
  key: string[];
}

// Postgres has no year 0, so a year-0 value would fail its cast.
const cursorDateSchema = z.iso.date().refine((value) => !value.startsWith("0000"));
const cursorTimestampSchema = z.iso
  .datetime({ precision: 6 })
  .refine((value) => !value.startsWith("0000"));
// The infinities and "24:00:00" are the store's stand-ins for a missing date or time.
const cursorOptionalDateSchema = cursorDateSchema.or(z.enum(["infinity", "-infinity"]));
const cursorOptionalTimeSchema = z.iso.time({ precision: 0 }).or(z.literal("24:00:00"));
// Postgres text cannot hold a NUL character.
const cursorTextSchema = z.string().refine((value) => !value.includes("\0"));
const recencyKeySchema = z.tuple([cursorTimestampSchema, z.uuid()]);

// Each tuple mirrors the sort key the store pages that view by.
const cursorKeySchemas = {
  today: z.tuple([
    cursorOptionalDateSchema,
    cursorOptionalDateSchema,
    cursorOptionalTimeSchema,
    cursorTimestampSchema,
    z.uuid(),
  ]),
  inbox: recencyKeySchema,
  waiting: recencyKeySchema,
  someday: recencyKeySchema,
  stale: z.tuple([cursorDateSchema, cursorDateSchema, cursorTimestampSchema, z.uuid()]),
  calendar: recencyKeySchema,
  "future-log": z.tuple([
    cursorDateSchema,
    z.enum(["0", "1"]),
    cursorOptionalTimeSchema,
    cursorTimestampSchema,
    z.uuid(),
  ]),
  all: recencyKeySchema,
} satisfies Record<ListEntriesView, z.ZodType<string[]>>;

const cursorColumnKeySchemas = {
  title: z.tuple([cursorTextSchema, cursorTimestampSchema, z.uuid()]),
  status: z.tuple([entryStatusSchema, cursorTimestampSchema, z.uuid()]),
  area: z.tuple([cursorTextSchema, cursorTimestampSchema, z.uuid()]),
  date: z.tuple([
    cursorOptionalDateSchema,
    cursorOptionalTimeSchema,
    cursorTimestampSchema,
    z.uuid(),
  ]),
  deadline: z.tuple([cursorOptionalDateSchema, cursorTimestampSchema, z.uuid()]),
} satisfies Record<EntryColumnSort["column"], z.ZodType<string[]>>;

const cursorPayloadSchema = z
  .object({
    view: listEntriesViewSchema,
    sort: entryColumnSortSchema.optional(),
    key: z.array(z.string()),
  })
  .refine(({ view, sort, key }) => {
    const keySchema =
      sort === undefined ? cursorKeySchemas[view] : cursorColumnKeySchemas[sort.column];
    return keySchema.safeParse(key).success;
  });

export function encodeEntriesCursor(cursor: Readonly<EntriesCursor>): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeEntriesCursor(raw: string): EntriesCursor | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    const result = cursorPayloadSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

const statusFilterQuerySchema = z.string().transform((raw, ctx): EntryStatus[] => {
  const parsed = parseStatusFilter(raw);
  if (parsed === null) {
    ctx.addIssue({
      code: "custom",
      message: "Expected active or comma-separated Entry Status values",
      params: { code: "invalid-status" },
    });
    return z.NEVER;
  }
  return parsed;
});

const cursorQuerySchema = z
  .string()
  .min(1)
  // A title sort's cursor holds a whole Title: 500 characters, JSON-escaped and base64-encoded.
  .max(5000)
  .transform((raw, ctx): EntriesCursor => {
    const parsed = decodeEntriesCursor(raw);
    if (parsed === null) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid cursor",
        params: { code: "invalid-cursor" },
      });
      return z.NEVER;
    }
    return parsed;
  });

const instantQuerySchema = z.iso
  .datetime()
  .refine((value) => !value.startsWith("0000"), { error: "Invalid ISO datetime" })
  .transform((value) => new Date(value));

export const listEntriesQuerySchema = z
  .object({
    view: listEntriesViewSchema.default("all"),
    today: isoDateStringSchema.optional(),
    start: isoDateStringSchema.optional(),
    end: isoDateStringSchema.optional(),
    includeClosed: booleanQuerySchema.optional(),
    status: statusFilterQuerySchema.optional(),
    type: entryTypeSchema.optional(),
    areaId: z.uuid().optional(),
    tagId: z.uuid().optional(),
    q: z.string().max(200).optional(),
    closedFrom: instantQuerySchema
      .describe("Only Entries closed at or after this instant, latest closed first")
      .optional(),
    closedBefore: instantQuerySchema
      .describe("Only Entries closed before this instant, latest closed first")
      .optional(),
    sort: entrySortColumnSchema.optional(),
    direction: sortDirectionSchema.optional(),
    cursor: cursorQuerySchema.optional(),
    limit: z.coerce.number().int().min(1).max(500).optional(),
  })
  .superRefine((query, ctx) => {
    if (
      (query.view === "today" || query.view === "stale" || query.view === "future-log") &&
      query.today === undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["today"],
        message: `today query parameter is required for the ${query.view} view`,
        params: { code: "required" },
      });
    }
    if (query.view === "calendar") {
      if (query.start === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["start"],
          message: "start query parameter is required for the calendar view",
          params: { code: "required" },
        });
      }
      if (query.end === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["end"],
          message: "end query parameter is required for the calendar view",
          params: { code: "required" },
        });
      }
      if (query.start !== undefined && query.end !== undefined) {
        if (query.end < query.start) {
          ctx.addIssue({
            code: "custom",
            path: ["end"],
            message: "end must be on or after start",
            params: { code: "invalid-date-range" },
          });
        } else if (diffCalendarDays(query.end, query.start) + 1 > CALENDAR_MAX_RANGE_DAYS) {
          ctx.addIssue({
            code: "custom",
            path: ["end"],
            message: `Calendar range must be at most ${CALENDAR_MAX_RANGE_DAYS} days`,
            params: { code: "range-too-large" },
          });
        }
      }
    } else {
      if (query.start !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["start"],
          message: "start query parameter is only supported on the calendar view",
          params: { code: "unsupported-for-view" },
        });
      }
      if (query.end !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["end"],
          message: "end query parameter is only supported on the calendar view",
          params: { code: "unsupported-for-view" },
        });
      }
    }
    if (query.view !== "all") {
      if (query.q !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["q"],
          message: "q query parameter is only supported on the all view",
          params: { code: "unsupported-for-view" },
        });
      }
      if (query.status !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["status"],
          message: "status query parameter is only supported on the all view",
          params: { code: "unsupported-for-view" },
        });
      }
      if (query.type !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["type"],
          message: "type query parameter is only supported on the all view",
          params: { code: "unsupported-for-view" },
        });
      }
      for (const field of ["closedFrom", "closedBefore"] as const) {
        if (query[field] !== undefined) {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: `${field} query parameter is only supported on the all view`,
            params: { code: "unsupported-for-view" },
          });
        }
      }
    }
    if (
      query.closedFrom !== undefined &&
      query.closedBefore !== undefined &&
      query.closedBefore <= query.closedFrom
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["closedBefore"],
        message: "closedBefore must be after closedFrom",
        params: { code: "invalid-date-range" },
      });
    }
    if (query.sort !== undefined && !sortableViews.has(query.view)) {
      ctx.addIssue({
        code: "custom",
        path: ["sort"],
        message: `sort query parameter is not supported on the ${query.view} view`,
        params: { code: "unsupported-for-view" },
      });
    }
    if ((query.sort === undefined) !== (query.direction === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: [query.sort === undefined ? "sort" : "direction"],
        message: "sort and direction query parameters must be used together",
        params: { code: "required" },
      });
    }
    if (
      query.cursor !== undefined &&
      (query.cursor.view !== query.view ||
        query.cursor.sort?.column !== query.sort ||
        query.cursor.sort?.direction !== query.direction)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["cursor"],
        message: "cursor was issued for a different view, sort or direction",
        params: { code: "invalid-cursor" },
      });
    }
    if (query.view === "all" && query.limit !== undefined && query.limit > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["limit"],
        message: "limit must be at most 100 on the all view",
        params: { code: "max-limit" },
      });
    }
  });

export const getEntryCountsQuerySchema = z.object({
  today: isoDateStringSchema,
});

export const getEntryQuerySchema = z.object({
  today: isoDateStringSchema.optional(),
});

export const createEntryRequestSchema = z
  .object({
    title: trimmedTitleSchema,
    body: bodySchema.default(""),
    type: entryTypeSchema.default("task"),
    status: entryStatusSchema.default("open"),
    areaId: z.uuid().optional(),
    tags: z.array(trimmedNameSchema).max(50).optional(),
    date: entryDateStringSchema.nullable().default(null),
    time: wallTimeStringSchema.nullable().default(null),
    deadline: isoDateStringSchema.nullable().default(null),
  })
  .superRefine((data, ctx) => {
    if (data.time !== null && (data.date === null || !isValidIsoDate(data.date))) {
      ctx.addIssue({
        code: "custom",
        path: ["time"],
        message: "time requires a day-precision date",
        params: { code: "invalid-time-date" },
      });
    }
  })
  .meta({ id: "CreateEntryRequest" });

export const updateEntryRequestSchema = z
  .object({
    title: trimmedTitleSchema.optional(),
    body: bodySchema.optional(),
    type: entryTypeSchema.optional(),
    status: entryStatusSchema.optional(),
    areaId: z.uuid().optional(),
    tags: z.array(trimmedNameSchema).max(50).optional(),
    date: entryDateStringSchema.nullable().optional(),
    time: wallTimeStringSchema.nullable().optional(),
    deadline: isoDateStringSchema.nullable().optional(),
  })
  .meta({ id: "UpdateEntryRequest" });

export const batchUpdateEntryItemSchema = z
  .object({
    id: z.uuid(),
    status: entryStatusSchema.optional(),
    date: entryDateStringSchema.nullable().optional(),
    time: wallTimeStringSchema.nullable().optional(),
  })
  .meta({ id: "BatchUpdateEntryItem" });

export const batchUpdateEntriesRequestSchema = z
  .object({
    items: z.array(batchUpdateEntryItemSchema).min(1).max(500),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (let index = 0; index < data.items.length; index += 1) {
      const item = data.items[index];
      if (item === undefined) {
        continue;
      }
      if (seen.has(item.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "id"],
          message: "Duplicate entry id in batch",
          params: { code: "duplicate-id" },
        });
      }
      seen.add(item.id);
    }
  })
  .meta({ id: "BatchUpdateEntriesRequest" });

export const batchUpdateEntriesResponseSchema = z
  .object({
    items: z.array(entrySchema),
  })
  .meta({ id: "BatchUpdateEntriesResponse" });

export type CreateEntryInput = z.infer<typeof createEntryRequestSchema>;
export type UpdateEntryInput = z.infer<typeof updateEntryRequestSchema>;
export type BatchUpdateEntryItem = z.infer<typeof batchUpdateEntryItemSchema>;
export type BatchUpdateEntriesInput = z.infer<typeof batchUpdateEntriesRequestSchema>;
export type BatchUpdateEntriesResponse = z.infer<typeof batchUpdateEntriesResponseSchema>;
export type EntryResponse = z.infer<typeof entrySchema>;
