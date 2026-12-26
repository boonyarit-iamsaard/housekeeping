import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { authSchema } from "./auth/auth.schema.ts";
import { domainSchema } from "./domain/domain.schema.ts";

const databaseSchema = { ...authSchema, ...domainSchema };

/**
 * Both the pooled client and a transaction satisfy this type, so tests can
 * run operations inside a rollback.
 */
export type Database = PgDatabase<NodePgQueryResultHKT, typeof databaseSchema>;

export interface DatabaseConnection {
  db: Database;
  pool: Pool;
  close: () => Promise<void>;
}

export function createDatabase(connectionString: string): DatabaseConnection {
  const pool = new Pool({ connectionString });
  pool.on("error", (error) => {
    console.error("Idle database client failed", error);
  });
  const db = drizzle({ client: pool, schema: databaseSchema });
  return {
    db,
    pool,
    close: () => pool.end(),
  };
}
