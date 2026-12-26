import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../auth/auth.schema.ts";

export const areas = pgTable(
  "areas",
  {
    id: uuid("id")
      .default(sql`uuidv7()`)
      .primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isProtected: boolean("is_protected").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("areas_user_lower_name_uidx").on(table.userId, sql`lower(${table.name})`),
    uniqueIndex("areas_user_protected_uidx")
      .on(table.userId)
      .where(sql`${table.isProtected} = true`),
    check(
      "areas_name_length_check",
      sql`char_length(btrim(${table.name})) >= 1 AND char_length(${table.name}) <= 100 AND ${table.name} = btrim(${table.name})`,
    ),
  ],
);

export const entries = pgTable(
  "entries",
  {
    id: uuid("id")
      .default(sql`uuidv7()`)
      .primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").default("").notNull(),
    type: text("type").$type<"task" | "event" | "note">().default("task").notNull(),
    status: text("status")
      .$type<"open" | "waiting" | "someday" | "done" | "dropped">()
      .default("open")
      .notNull(),
    areaId: uuid("area_id")
      .notNull()
      .references(() => areas.id, { onDelete: "restrict" }),
    dateValue: date("date_value", { mode: "string" }),
    datePrecision: text("date_precision").$type<"day" | "month">(),
    time: time("time", { precision: 0 }),
    deadline: date("deadline", { mode: "string" }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("entries_user_status_date_idx").on(table.userId, table.status, table.dateValue),
    index("entries_user_deadline_idx")
      .on(table.userId, table.deadline)
      .where(sql`${table.deadline} IS NOT NULL`),
    index("entries_user_area_idx").on(table.userId, table.areaId),
    index("entries_user_updated_idx").on(table.userId, table.updatedAt.desc(), table.id.desc()),
    index("entries_user_created_idx").on(table.userId, table.createdAt.desc(), table.id.desc()),
    check(
      "entries_title_length_check",
      sql`char_length(btrim(${table.title})) >= 1 AND char_length(${table.title}) <= 500 AND ${table.title} = btrim(${table.title})`,
    ),
    check("entries_body_length_check", sql`char_length(${table.body}) <= 50000`),
    check("entries_type_check", sql`${table.type} IN ('task', 'event', 'note')`),
    check(
      "entries_status_check",
      sql`${table.status} IN ('open', 'waiting', 'someday', 'done', 'dropped')`,
    ),
    check(
      "entries_date_precision_pair_check",
      sql`(${table.dateValue} IS NULL) = (${table.datePrecision} IS NULL)`,
    ),
    check(
      "entries_date_precision_value_check",
      sql`${table.datePrecision} IS NULL OR ${table.datePrecision} IN ('day', 'month')`,
    ),
    check(
      "entries_month_precision_day_one_check",
      sql`${table.datePrecision} IS DISTINCT FROM 'month' OR EXTRACT(DAY FROM ${table.dateValue}) = 1`,
    ),
    check(
      "entries_time_requires_day_date_check",
      sql`${table.time} IS NULL OR ${table.datePrecision} = 'day'`,
    ),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id")
      .default(sql`uuidv7()`)
      .primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("tags_user_lower_name_uidx").on(table.userId, sql`lower(${table.name})`),
    check(
      "tags_name_length_check",
      sql`char_length(btrim(${table.name})) >= 1 AND char_length(${table.name}) <= 100 AND ${table.name} = btrim(${table.name})`,
    ),
  ],
);

export const entryTags = pgTable(
  "entry_tags",
  {
    entryId: uuid("entry_id")
      .notNull()
      .references(() => entries.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.entryId, table.tagId] }),
    index("entry_tags_tag_entry_idx").on(table.tagId, table.entryId),
  ],
);

export const creationReceipts = pgTable(
  "creation_receipts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(),
    responseStatus: integer("response_status").notNull(),
    responseBody: jsonb("response_body").notNull(),
    location: text("location").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.idempotencyKey] }),
    check(
      "creation_receipts_idempotency_key_length_check",
      sql`char_length(${table.idempotencyKey}) >= 1 AND char_length(${table.idempotencyKey}) <= 255`,
    ),
  ],
);

export const domainSchema = {
  areas,
  entries,
  tags,
  entryTags,
  creationReceipts,
};
