import { createAuth } from "@housekeeping/auth/config";
import { users } from "@housekeeping/database/auth";
import type { Database } from "@housekeeping/database/connection";
import { createDatabase } from "@housekeeping/database/connection";
import { assertNoOtherAccounts, demoAccountEmail } from "@housekeeping/database/demo-account";
import { areas, entries, entryTags, tags } from "@housekeeping/database/domain";
import { assertLocalDatabaseUrl } from "@housekeeping/database/local-database-url";
import { addCalendarDays, addCalendarMonths, parseEntryDate } from "@housekeeping/domain/entry";
import { eq } from "drizzle-orm";
import type { AreaKey, RelativeEntryDate, TagName } from "./sample-entries-cases.ts";
import { customAreaCases, defaultAreaNames, entryCases, tagNames } from "./sample-entries-cases.ts";

export interface DemoCredentials {
  email: string;
  password: string;
}

export interface SeedSampleEntriesOptions {
  /** Seeds even when the database holds accounts other than the demo one. */
  allowOtherAccounts?: boolean;
  /** Overrides the local calendar date (`YYYY-MM-DD`) relative entries anchor to. */
  today?: string;
}

// A fixed fake password: the local-only guard keeps it off any real database.
const demoPassword = "demo-password-for-local-use";

// Better Auth needs a 32-character secret to build; sign-up here issues a
// session nobody uses, so the value protects nothing.
const seedAuthSecret = "sample-entries-seed-secret-not-for-real-use";

function resolveToday(): string {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function resolveEntryDate(today: string, date: RelativeEntryDate | undefined) {
  if (date === undefined) {
    return { dateValue: null, datePrecision: null };
  }
  const formatted =
    date.precision === "day"
      ? addCalendarDays(today, date.daysFromToday)
      : addCalendarMonths(today, date.monthsFromToday);
  const parsed = parseEntryDate(formatted);
  if (parsed === null) {
    throw new Error(`Sample entries produced invalid date: ${formatted}`);
  }
  return parsed;
}

function resolveClosedAt(today: string, daysFromToday: number | undefined): Date | null {
  if (daysFromToday === undefined) {
    return null;
  }
  return new Date(`${addCalendarDays(today, daysFromToday)}T12:00:00.000Z`);
}

function requireId<Key extends string>(ids: ReadonlyMap<Key, string>, key: Key): string {
  const id = ids.get(key);
  if (id === undefined) {
    throw new Error(`Sample entries reference ${key}, which does not exist`);
  }
  return id;
}

async function createAreas(db: Database, userId: string): Promise<Map<AreaKey, string>> {
  await db
    .insert(areas)
    .values(customAreaCases.map((area) => ({ userId, name: area.name, isProtected: false })));

  const rows = await db
    .select({ id: areas.id, name: areas.name })
    .from(areas)
    .where(eq(areas.userId, userId));
  const idByName = new Map(rows.map((row) => [row.name, row.id]));

  const ids = new Map<AreaKey, string>();
  ids.set("personal", requireId(idByName, defaultAreaNames.personal));
  ids.set("work", requireId(idByName, defaultAreaNames.work));
  for (const area of customAreaCases) {
    ids.set(area.key, requireId(idByName, area.name));
  }
  return ids;
}

async function createTags(db: Database, userId: string): Promise<Map<TagName, string>> {
  const inserted = await db
    .insert(tags)
    .values(tagNames.map((name) => ({ userId, name })))
    .returning({ id: tags.id, name: tags.name });

  const idByName = new Map(inserted.map((row) => [row.name, row.id]));
  const ids = new Map<TagName, string>();
  for (const name of tagNames) {
    ids.set(name, requireId(idByName, name));
  }
  return ids;
}

interface WriteEntriesOptions {
  userId: string;
  today: string;
  areaIds: ReadonlyMap<AreaKey, string>;
  tagIds: ReadonlyMap<TagName, string>;
}

async function createEntries(
  db: Database,
  { userId, today, areaIds, tagIds }: Readonly<WriteEntriesOptions>,
): Promise<void> {
  const values = entryCases.map((sample) => {
    const { dateValue, datePrecision } = resolveEntryDate(today, sample.date);
    return {
      userId,
      title: sample.title,
      body: sample.body ?? "",
      type: sample.type,
      status: sample.status,
      areaId: requireId(areaIds, sample.area),
      dateValue,
      datePrecision,
      time: sample.time ?? null,
      deadline:
        sample.deadlineDaysFromToday === undefined
          ? null
          : addCalendarDays(today, sample.deadlineDaysFromToday),
      closedAt: resolveClosedAt(today, sample.closedDaysFromToday),
    };
  });

  const inserted = await db
    .insert(entries)
    .values(values)
    .returning({ id: entries.id, title: entries.title });

  // Match returned rows by title instead of array index because PostgreSQL
  // does not formally guarantee RETURNING order for multi-row inserts.
  const idByTitle = new Map<string, string>();
  for (const row of inserted) {
    if (idByTitle.has(row.title)) {
      throw new Error(`Sample entries contain duplicate title: ${row.title}`);
    }
    idByTitle.set(row.title, row.id);
  }

  const links: { entryId: string; tagId: string }[] = [];
  for (const sample of entryCases) {
    const entryId = requireId(idByTitle, sample.title);
    for (const tagName of sample.tags ?? []) {
      links.push({
        entryId,
        tagId: requireId(tagIds, tagName),
      });
    }
  }

  if (links.length > 0) {
    await db.insert(entryTags).values(links);
  }
}

async function removeExistingDemoAccount(db: Database): Promise<void> {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, demoAccountEmail));
  if (!existing) {
    return;
  }
  // `entries.area_id` references `areas.id` with ON DELETE RESTRICT, so delete
  // the user's entries before deleting the user row that cascades to areas.
  await db.delete(entries).where(eq(entries.userId, existing.id));
  await db.delete(users).where(eq(users.id, existing.id));
}

async function writeSampleEntries(
  db: Database,
  { userId, today }: Readonly<{ userId: string; today: string }>,
): Promise<void> {
  const areaIds = await createAreas(db, userId);
  const tagIds = await createTags(db, userId);
  await createEntries(db, { userId, today, areaIds, tagIds });
}

/**
 * Fills a local, migrated database with sample entries owned by the demo
 * account and returns the credentials that sign in to it. A re-run replaces
 * the demo account; any other account is never written or deleted.
 */
export async function seedSampleEntries(
  url: string,
  options: Readonly<SeedSampleEntriesOptions> = {},
): Promise<DemoCredentials> {
  assertLocalDatabaseUrl(url, "seed");
  const today = options.today ?? resolveToday();
  const connection = createDatabase(url);
  try {
    if (!options.allowOtherAccounts) {
      await assertNoOtherAccounts(connection.pool, "seed");
    }
    await removeExistingDemoAccount(connection.db);
    const auth = createAuth({
      db: connection.db,
      secret: seedAuthSecret,
      baseURL: "http://localhost:4000",
      signUpEnabled: true,
      rateLimitEnabled: false,
    });
    const { user } = await auth.api.signUpEmail({
      body: { name: "Demo", email: demoAccountEmail, password: demoPassword },
    });
    await writeSampleEntries(connection.db, { userId: user.id, today });
    return { email: demoAccountEmail, password: demoPassword };
  } finally {
    await connection.close();
  }
}
