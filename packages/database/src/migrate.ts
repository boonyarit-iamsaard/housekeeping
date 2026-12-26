import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { assertNoOtherAccounts } from "./demo-account.ts";
import { assertLocalDatabaseUrl } from "./local-database-url.ts";

export const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

export interface MigrateDatabaseOptions {
  migrationsFolder?: string;
  lockTimeoutMs?: number;
}

export async function migrateDatabase(
  url: string,
  options: Readonly<MigrateDatabaseOptions> = {},
): Promise<void> {
  const pool = new Pool({
    connectionString: url,
    lock_timeout: options.lockTimeoutMs,
  });
  try {
    await migrate(drizzle({ client: pool }), {
      migrationsFolder: options.migrationsFolder ?? migrationsFolder,
    });
  } finally {
    await pool.end();
  }
}

export interface FreshDatabaseOptions {
  /** Resets even when the database holds accounts other than the demo one. */
  allowOtherAccounts?: boolean;
}

export async function freshDatabase(
  url: string,
  options: Readonly<FreshDatabaseOptions> = {},
): Promise<void> {
  assertLocalDatabaseUrl(url);

  const pool = new Pool({ connectionString: url });
  try {
    if (!options.allowOtherAccounts) {
      await assertNoOtherAccounts(pool, "reset");
    }
    await pool.query(`
      DROP SCHEMA IF EXISTS public CASCADE;
      DROP SCHEMA IF EXISTS drizzle CASCADE;
      CREATE SCHEMA public;
    `);
  } finally {
    await pool.end();
  }

  await migrateDatabase(url);
}
