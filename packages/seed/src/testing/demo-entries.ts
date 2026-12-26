import { createAuth } from "@housekeeping/auth/config";
import { users } from "@housekeeping/database/auth";
import type { Database } from "@housekeeping/database/connection";
import { areas, entries, entryTags, tags } from "@housekeeping/database/domain";
import { migrateDatabase } from "@housekeeping/database/migrate";
import { withEmptyDatabase } from "@housekeeping/database/testing/empty-database";
import { withConnection } from "@housekeeping/database/testing/with-connection";
import { eq } from "drizzle-orm";
import type { DemoCredentials } from "../sample-entries.ts";

/** Runs `run` against a migrated database of its own, as `db:fresh` leaves one. */
export function withMigratedDatabase(run: (url: string) => Promise<void>) {
  return withEmptyDatabase(async (url) => {
    await migrateDatabase(url);
    await run(url);
  });
}

function createTestAuth(db: Database) {
  return createAuth({
    db,
    secret: "demo-entries-test-secret-with-at-least-32-chars",
    baseURL: "http://localhost:4000",
  });
}

export function signIn(url: string, credentials: DemoCredentials) {
  return withConnection(url, ({ db }) => createTestAuth(db).api.signInEmail({ body: credentials }));
}

export const otherAccountEmail = "other@housekeeping.test";

/** Signs up an account that is not the demo one and gives it a custom area, tag, and entry. */
export function addOtherAccount(url: string) {
  return withConnection(url, async ({ db }) => {
    const { user } = await createTestAuth(db).api.signUpEmail({
      body: {
        name: "Other",
        email: otherAccountEmail,
        password: "other-account-password",
      },
    });
    const [area] = await db
      .insert(areas)
      .values({ userId: user.id, name: "Kept Area", isProtected: false })
      .returning({ id: areas.id });
    if (!area) {
      throw new Error("Failed to insert test area");
    }
    const [tag] = await db
      .insert(tags)
      .values({ userId: user.id, name: "kept-tag" })
      .returning({ id: tags.id });
    if (!tag) {
      throw new Error("Failed to insert test tag");
    }
    const [entry] = await db
      .insert(entries)
      .values({
        userId: user.id,
        title: "Keep me",
        areaId: area.id,
      })
      .returning({ id: entries.id });
    if (!entry) {
      throw new Error("Failed to insert test entry");
    }
    await db.insert(entryTags).values({ entryId: entry.id, tagId: tag.id });
  });
}

/** Everything the account with this email owns, read directly from PostgreSQL. */
export function readOwnedRecords(url: string, email: string) {
  return withConnection(url, async ({ db }) => {
    const owners = await db.select().from(users).where(eq(users.email, email));
    const [owner] = owners;
    if (!owner) {
      return {
        accounts: 0,
        areas: [],
        tags: [],
        entries: [],
        entryTags: [],
      };
    }
    return {
      accounts: owners.length,
      areas: await db.select().from(areas).where(eq(areas.userId, owner.id)),
      tags: await db.select().from(tags).where(eq(tags.userId, owner.id)),
      entries: await db.select().from(entries).where(eq(entries.userId, owner.id)),
      entryTags: await db
        .select({ entryId: entryTags.entryId, tagId: entryTags.tagId })
        .from(entryTags)
        .innerJoin(entries, eq(entries.id, entryTags.entryId))
        .where(eq(entries.userId, owner.id)),
    };
  });
}
