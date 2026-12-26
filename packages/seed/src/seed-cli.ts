import { parseDatabaseUrl } from "@housekeeping/database/database-url";
import { allowOtherAccountsFlag } from "@housekeeping/database/demo-account";
import { formatDemoCredentials } from "./demo-credentials.ts";
import { seedSampleEntries } from "./sample-entries.ts";

try {
  const credentials = await seedSampleEntries(parseDatabaseUrl(), {
    allowOtherAccounts: process.argv.includes(allowOtherAccountsFlag),
  });
  console.log(formatDemoCredentials(credentials));
} catch (error: unknown) {
  console.error(error);
  process.exitCode = 1;
}
