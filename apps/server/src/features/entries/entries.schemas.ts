import {
  ENTRY_STATUSES,
  ENTRY_TYPES,
  isValidIsoDate,
  isValidIsoMonth,
  isValidWallTime,
} from "@housekeeping/domain/entry";
import * as z from "zod";

export const entryTypeSchema = z.enum(ENTRY_TYPES).meta({ id: "EntryType" });
export const entryStatusSchema = z.enum(ENTRY_STATUSES).meta({ id: "EntryStatus" });

export const entryAreaRefSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
  })
  .meta({ id: "EntryAreaRef" });

export const entryTagRefSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
  })
  .meta({ id: "EntryTagRef" });

export const entrySchema = z
  .object({
    id: z.string().uuid(),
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
    closedAt: z.string().datetime().nullable(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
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
  id: z.string().uuid(),
});

const isoDateStringSchema = z
  .string()
  .refine(isValidIsoDate, { message: "Expected YYYY-MM-DD", params: { code: "invalid-date" } });

const entryDateStringSchema = z
  .string()
  .refine((value) => isValidIsoDate(value) || isValidIsoMonth(value), {
    message: "Expected YYYY-MM-DD or YYYY-MM",
    params: { code: "invalid-date" },
  });

const wallTimeStringSchema = z
  .string()
  .refine(isValidWallTime, { message: "Expected HH:mm", params: { code: "invalid-time" } });

const trimmedTitleSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(500));

const bodySchema = z.string().max(50_000);

const booleanQuerySchema = z.enum(["true", "false"]).transform((value) => value === "true");

export const listEntriesViewSchema = z.enum([
  "today",
  "inbox",
  "waiting",
  "someday",
  "stale",
  "future-log",
]);
export type ListEntriesView = z.infer<typeof listEntriesViewSchema>;

export const listEntriesQuerySchema = z
  .object({
    view: listEntriesViewSchema.default("today"),
    today: isoDateStringSchema.optional(),
    includeClosed: booleanQuerySchema.optional(),
    limit: z.coerce.number().int().min(1).max(500).default(200),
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
    areaId: z.string().uuid().optional(),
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
    areaId: z.string().uuid().optional(),
    date: entryDateStringSchema.nullable().optional(),
    time: wallTimeStringSchema.nullable().optional(),
    deadline: isoDateStringSchema.nullable().optional(),
  })
  .meta({ id: "UpdateEntryRequest" });

export type CreateEntryInput = z.infer<typeof createEntryRequestSchema>;
export type UpdateEntryInput = z.infer<typeof updateEntryRequestSchema>;
export type EntryResponse = z.infer<typeof entrySchema>;
