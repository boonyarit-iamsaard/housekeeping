import type { ChildProcess } from "node:child_process";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { startTestDatabase } from "@housekeeping/database/testing/start-database";
import { seedSampleEntries } from "@housekeeping/seed/sample-entries";

const requireFromScript = createRequire(import.meta.url);
const serverDirectory = fileURLToPath(new URL("../../../server/", import.meta.url));

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`The browser test API needs ${name}`);
  }
  return value;
}

interface ServerOptions {
  port: number;
  clientOrigin: string;
  environment: NodeJS.ProcessEnv;
}

function startApiServer({
  port,
  clientOrigin,
  environment,
}: Readonly<ServerOptions>): ChildProcess {
  return spawn(process.execPath, [requireFromScript.resolve("tsx/cli"), "src/server.ts"], {
    cwd: serverDirectory,
    env: {
      ...environment,
      PORT: String(port),
      BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
      BETTER_AUTH_URL: `http://localhost:${port}`,
      CLIENT_ORIGINS: clientOrigin,
      AUTH_RATE_LIMIT_ENABLED: "false",
      AUTH_SIGN_UP_ENABLED: "true",
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
}

async function stopApiServer(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  const exited = once(child, "exit");
  child.kill("SIGTERM");
  await exited;
}

async function main(): Promise<void> {
  const port = Number(requiredEnv("TEST_API_PORT"));
  const clientOrigin = requiredEnv("TEST_CLIENT_ORIGIN");
  const { container, environment } = await startTestDatabase();
  // Only the shot spec reads the demo account; other specs sign up their own users.
  if (process.env.SHOT_ROUTES) {
    await seedSampleEntries(environment.DATABASE_URL);
  }
  const apiServer = startApiServer({ port, clientOrigin, environment });

  function stopAndExit(code: number): void {
    process.off("SIGTERM", stopOnSignal);
    process.off("SIGINT", stopOnSignal);
    apiServer.off("exit", stopOnApiExit);
    stopApiServer(apiServer)
      .finally(() => container.stop())
      .then(
        () => process.exit(code),
        (error: unknown) => {
          console.error("Stopping the browser test API failed", error);
          process.exit(1);
        },
      );
  }

  function stopOnSignal(): void {
    stopAndExit(0);
  }

  function stopOnApiExit(): void {
    console.error("The API server exited early");
    stopAndExit(1);
  }

  process.once("SIGTERM", stopOnSignal);
  process.once("SIGINT", stopOnSignal);
  apiServer.once("exit", stopOnApiExit);
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exit(1);
}
