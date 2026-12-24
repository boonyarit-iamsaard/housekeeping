import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";

const requireFromScript = createRequire(import.meta.url);

async function main(): Promise<void> {
  const cliPath = requireFromScript.resolve("@playwright/test/cli");
  const child = spawn(process.execPath, [cliPath, "test", ...process.argv.slice(2)], {
    stdio: "inherit",
    env: process.env,
  });

  const [code] = await once(child, "exit");
  process.exit(typeof code === "number" ? code : 1);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
