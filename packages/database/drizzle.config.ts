import { defineConfig } from "drizzle-kit";
import { parseDatabaseUrl } from "./src/database-url.ts";

const connectingCommands = new Set(["push", "migrate", "studio"]);
const command = process.argv[2];
const url =
  command !== undefined && connectingCommands.has(command) ? parseDatabaseUrl() : undefined;

export default defineConfig({
  schema: "./src/**/*.schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  ...(url === undefined ? {} : { dbCredentials: { url } }),
});
