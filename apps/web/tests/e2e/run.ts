import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const requireFromScript = createRequire(import.meta.url);
const clientDirectory = fileURLToPath(new URL("../../", import.meta.url));
const viteBin = join(clientDirectory, "node_modules/vite/bin/vite.js");

export interface RunE2eOptions {
  argv?: readonly string[];
  env?: NodeJS.ProcessEnv;
}

interface ParsedArgs {
  ciFlag: boolean;
  forwarded: string[];
}

function parseArgs(argv: readonly string[]): ParsedArgs {
  const ciFlag = argv.includes("--ci");
  const withoutCi = argv.filter((arg) => arg !== "--ci");
  const forwarded = withoutCi[0] === "--" ? withoutCi.slice(1) : withoutCi;
  return { ciFlag, forwarded };
}

async function availablePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not allocate a browser test port"));
        return;
      }
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolvePort(address.port);
      });
    });
  });
}

interface BuildOptions {
  apiOrigin: string;
  distDirectory: string;
  env: NodeJS.ProcessEnv;
}

async function buildClient({
  apiOrigin,
  distDirectory,
  env,
}: Readonly<BuildOptions>): Promise<void> {
  const child = spawn(
    process.execPath,
    [viteBin, "build", "--outDir", distDirectory, "--logLevel", "warn"],
    {
      cwd: clientDirectory,
      env: { ...env, VITE_API_ORIGIN: apiOrigin },
      stdio: ["ignore", "inherit", "inherit"],
    },
  );
  const [code] = await once(child, "exit");
  if (code !== 0) {
    throw new Error(`The client build exited with ${code}`);
  }
}

interface PlaywrightOptions {
  clientPort: number;
  apiPort: number;
  distDirectory: string | undefined;
  args: readonly string[];
  env: NodeJS.ProcessEnv;
}

function runPlaywright({
  clientPort,
  apiPort,
  distDirectory,
  args,
  env,
}: Readonly<PlaywrightOptions>): Promise<number> {
  return new Promise<number>((resolveCode, reject) => {
    const cliPath = requireFromScript.resolve("@playwright/test/cli");
    const child = spawn(process.execPath, [cliPath, "test", ...args], {
      stdio: "inherit",
      detached: process.platform !== "win32",
      env: {
        ...env,
        TEST_APP_PORT: String(clientPort),
        TEST_API_PORT: String(apiPort),
        ...(distDirectory === undefined ? {} : { CI: "1", TEST_APP_DIST: distDirectory }),
      },
    });

    let interruptedExitCode: number | undefined;
    function interrupt(): void {
      interruptedExitCode = 130;
      child.kill("SIGINT");
    }
    function terminate(): void {
      interruptedExitCode = 143;
      // Playwright handles SIGINT by tearing down its managed web servers.
      child.kill("SIGINT");
    }
    function removeSignalHandlers(): void {
      process.off("SIGINT", interrupt);
      process.off("SIGTERM", terminate);
    }

    process.once("SIGINT", interrupt);
    process.once("SIGTERM", terminate);
    child.once("error", (error) => {
      removeSignalHandlers();
      reject(error);
    });
    child.once("close", (code) => {
      removeSignalHandlers();
      resolveCode(interruptedExitCode ?? code ?? 1);
    });
  });
}

export async function runE2e(options: Readonly<RunE2eOptions> = {}): Promise<number> {
  const argv = options.argv ?? process.argv.slice(2);
  const env = options.env ?? process.env;
  const { ciFlag, forwarded } = parseArgs(argv);
  const isCI = ciFlag || Boolean(env.CI);

  const [clientPort, apiPort] = await Promise.all([availablePort(), availablePort()]);
  const distDirectory = isCI ? await mkdtemp(join(tmpdir(), "housekeeping-web-e2e-")) : undefined;

  try {
    if (distDirectory !== undefined) {
      await buildClient({
        apiOrigin: `http://localhost:${apiPort}`,
        distDirectory,
        env,
      });
    }
    return await runPlaywright({
      clientPort,
      apiPort,
      distDirectory,
      args: forwarded,
      env,
    });
  } finally {
    if (distDirectory !== undefined) {
      await rm(distDirectory, { recursive: true, force: true });
    }
  }
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  return resolve(entry) === fileURLToPath(import.meta.url);
}

if (isDirectExecution()) {
  runE2e()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    });
}
