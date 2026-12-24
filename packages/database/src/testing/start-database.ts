import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { migrateDatabase } from "../migrate.ts";

export async function startTestDatabase() {
  const container = await new PostgreSqlContainer("postgres:18-alpine")
    .withDatabase("housekeeping_test")
    .start();
  const databaseUrl = container.getConnectionUri();
  const environment = {
    ...process.env,
    DATABASE_URL: databaseUrl,
  };
  try {
    await migrateDatabase(databaseUrl);
  } catch (error) {
    await container.stop();
    throw error;
  }
  return { container, environment };
}
