import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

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
