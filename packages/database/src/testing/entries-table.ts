import { sql } from "drizzle-orm";
import { Client } from "pg";
import { createDatabase } from "../connection.ts";

/** Whether the `entries` table has `column`, as a migration may add it. */
export async function hasEntryColumn(url: string, column: string): Promise<boolean> {
  const connection = createDatabase(url);
  try {
    const result = await connection.db.execute(
      sql`SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'entries'
            AND column_name = ${column}`,
    );
    return result.rows.length > 0;
  } finally {
    await connection.close();
  }
}

/**
 * Runs `run` while another connection holds an exclusive lock on `entries`,
 * as a long query from the running app would. The lock's transaction changes
 * nothing and rolls back once `run` settles.
 */
export async function withLockedEntries<T>(url: string, run: () => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("LOCK TABLE entries IN ACCESS EXCLUSIVE MODE");
    return await run();
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
}
