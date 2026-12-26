import { parseDatabaseUrl } from "@housekeeping/database/database-url";
import { allowOtherAccountsFlag } from "@housekeeping/database/demo-account";
import { freshDatabase } from "@housekeeping/database/migrate";
import { formatDemoCredentials } from "./demo-credentials.ts";
import { seedSampleEntries } from "./sample-entries.ts";

const seedFlag = "--seed";

try {
  const url = parseDatabaseUrl();
  const allowOtherAccounts = process.argv.includes(allowOtherAccountsFlag);
  await freshDatabase(url, { allowOtherAccounts });
  if (process.argv.includes(seedFlag)) {
    // The reset left no account behind, so the seed needs no override.
    console.log(formatDemoCredentials(await seedSampleEntries(url)));
  }
} catch (error: unknown) {
  console.error(error);
  process.exitCode = 1;
}
