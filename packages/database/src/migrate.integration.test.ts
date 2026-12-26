import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { users } from "./auth/auth.schema.ts";
import { allowOtherAccountsFlag, demoAccountEmail } from "./demo-account.ts";
import { freshDatabase, migrateDatabase } from "./migrate.ts";
import { withEmptyDatabase } from "./testing/empty-database.ts";
import { createTestUser } from "./testing/test-database.ts";
import { testDatabaseUrl } from "./testing/url.ts";
import { withConnection } from "./testing/with-connection.ts";

// Migrations can exceed Vitest's 5 s default on a loaded machine; matches the
// integration project's hookTimeout.
const migrationTestOptions = { timeout: 60_000 };

function readAppliedMigrationHashes(url: string) {
  return withConnection(url, async ({ db }) => {
    const result = await db.execute<{ hash: string }>(
      sql`SELECT hash FROM drizzle.__drizzle_migrations ORDER BY id`,
    );
    return result.rows.map((row) => row.hash);
  });
}

describe("migrateDatabase", () => {
  test(
    "changes nothing when run again and leaves the schema usable",
    migrationTestOptions,
    async () => {
      const url = testDatabaseUrl();
      const appliedBefore = await readAppliedMigrationHashes(url);

      await migrateDatabase(url);

      expect(appliedBefore).not.toHaveLength(0);
      expect(await readAppliedMigrationHashes(url)).toEqual(appliedBefore);

      await withConnection(url, async ({ db }) => {
        const user = await createTestUser(db);
        const [storedUser] = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, user.id));

        expect(storedUser?.id).toBe(user.id);
      });
    },
  );
});

describe("freshDatabase", () => {
  test("refuses a database that is not on this machine before connecting", async () => {
    await expect(freshDatabase("postgresql://u:p@db.invalid:5432/housekeeping")).rejects.toThrow(
      'Refusing to reset non-local database host "db.invalid"',
    );
  });

  test("resets the schema and reapplies migrations", migrationTestOptions, async () => {
    await withEmptyDatabase(async (url) => {
      await migrateDatabase(url);
      const { id: userId } = await withConnection(url, ({ db }) => createTestUser(db));

      await freshDatabase(url, { allowOtherAccounts: true });

      await withConnection(url, async ({ db }) => {
        const rows = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
        expect(rows).toHaveLength(0);

        const newUser = await createTestUser(db);
        expect(newUser.id).not.toBe(userId);
      });
    });
  });
});

function insertAccount(url: string, email: string) {
  return withConnection(url, async ({ db }) => {
    await db.insert(users).values({ name: "Someone", email });
  });
}

function readAccountEmails(url: string) {
  return withConnection(url, async ({ db }) => {
    const rows = await db.select({ email: users.email }).from(users);
    return rows.map((row) => row.email);
  });
}

describe("freshDatabase with other accounts", () => {
  test(
    "refuses a database holding another account, names the override and drops nothing",
    migrationTestOptions,
    async () => {
      await withEmptyDatabase(async (url) => {
        await migrateDatabase(url);
        await insertAccount(url, demoAccountEmail);
        await insertAccount(url, "owner@example.com");

        await expect(freshDatabase(url)).rejects.toThrow(allowOtherAccountsFlag);

        expect((await readAccountEmails(url)).toSorted()).toEqual(
          [demoAccountEmail, "owner@example.com"].toSorted(),
        );
      });
    },
  );

  test("resets that database when told to allow other accounts", migrationTestOptions, async () => {
    await withEmptyDatabase(async (url) => {
      await migrateDatabase(url);
      await insertAccount(url, "owner@example.com");

      await freshDatabase(url, { allowOtherAccounts: true });

      expect(await readAccountEmails(url)).toEqual([]);
    });
  });

  test(
    "resets without the flag when the database is unmigrated, has no accounts or only the demo account",
    migrationTestOptions,
    async () => {
      await withEmptyDatabase(async (url) => {
        await freshDatabase(url);
        expect(await readAccountEmails(url)).toEqual([]);

        await freshDatabase(url);

        await insertAccount(url, demoAccountEmail);
        await freshDatabase(url);
        expect(await readAccountEmails(url)).toEqual([]);
      });
    },
  );
});
