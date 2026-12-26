import type { DatabaseConnection } from "../connection.ts";
import { createDatabase } from "../connection.ts";

/** Runs `run` against a connection to `url` and closes it once `run` settles. */
export async function withConnection<Result>(
  url: string,
  run: (connection: DatabaseConnection) => Promise<Result>,
) {
  const connection = createDatabase(url);
  try {
    return await run(connection);
  } finally {
    await connection.close();
  }
}
