import { parseDatabaseUrl } from "./database-url.ts";
import { migrateDatabase } from "./migrate.ts";

try {
  await migrateDatabase(parseDatabaseUrl());
} catch (error: unknown) {
  console.error(error);
  process.exitCode = 1;
}
