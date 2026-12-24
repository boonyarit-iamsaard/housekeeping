import { describe, expect, it } from "vitest";
import { accounts, sessions, users, verifications } from "./auth.schema.ts";
import { setupTestDatabase } from "../testing/test-database.ts";

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const { withRollback } = setupTestDatabase();

describe("auth schema migration", () => {
  it("generates uuidv7 primary keys for all auth tables", async () => {
    await withRollback(async (db) => {
      const [user] = await db
        .insert(users)
        .values({ name: "Owner", email: "owner@test.local" })
        .returning({ id: users.id });
      expect(user?.id).toMatch(UUID_V7_PATTERN);

      const userId = user?.id;
      if (!userId) {
        throw new Error("Expected inserted user id");
      }

      const [session] = await db
        .insert(sessions)
        .values({
          token: `tok-${Date.now()}`,
          expiresAt: new Date(Date.now() + 60_000),
          userId,
        })
        .returning({ id: sessions.id });
      expect(session?.id).toMatch(UUID_V7_PATTERN);

      const [account] = await db
        .insert(accounts)
        .values({
          accountId: userId,
          providerId: "credential",
          userId,
        })
        .returning({ id: accounts.id });
      expect(account?.id).toMatch(UUID_V7_PATTERN);

      const [verification] = await db
        .insert(verifications)
        .values({
          identifier: "owner@test.local",
          value: "code",
          expiresAt: new Date(Date.now() + 60_000),
        })
        .returning({ id: verifications.id });
      expect(verification?.id).toMatch(UUID_V7_PATTERN);
    });
  });

  it("rolls back writes performed inside withRollback", async () => {
    await withRollback(async (db) => {
      await db.insert(users).values({ name: "Ephemeral", email: "ephemeral@test.local" });
    });

    await withRollback(async (db) => {
      const found = await db.query.users.findFirst({
        where: (table, { eq }) => eq(table.email, "ephemeral@test.local"),
      });
      expect(found).toBeUndefined();
    });
  });
});
