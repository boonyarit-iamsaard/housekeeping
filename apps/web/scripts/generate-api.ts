import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@hey-api/openapi-ts";
import { OPENAPI_DOCUMENT_PATH } from "@housekeeping/server/src/core/http/openapi.ts";
import { createUnitTestApp } from "@housekeeping/server/src/testing/create-unit-test-app.ts";

// The client is generated from the server's own OpenAPI 3.1 document, served
// in-process by the same app factory the server's unit tests use, so no server
// needs to run and no database is reached. Both `openapi.json` and `generated/`
// are committed; `--check` writes nothing and fails the build on drift.
const API_DIR = fileURLToPath(new URL("../src/core/api", import.meta.url));
const DOCUMENT_FILE = join(API_DIR, "openapi.json");
const GENERATED_DIR = join(API_DIR, "generated");

function normalizeLineEndings(content: string): string {
  return content.replaceAll("\r\n", "\n");
}

async function fetchServerDocument(): Promise<string> {
  const response = await createUnitTestApp().request(OPENAPI_DOCUMENT_PATH);
  if (!response.ok) {
    throw new Error(`The server answered ${response.status} for ${OPENAPI_DOCUMENT_PATH}`);
  }
  return `${JSON.stringify(await response.json(), null, 2)}\n`;
}

async function collectFiles(rootDir: string, currentDir = rootDir): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  let entries;
  try {
    entries = await readdir(currentDir, { withFileTypes: true });
  } catch {
    return files;
  }

  const results = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        const nested = await collectFiles(rootDir, fullPath);
        return [...nested.entries()];
      }
      if (entry.isFile()) {
        const rel = relative(rootDir, fullPath).replaceAll("\\", "/");
        const content = normalizeLineEndings(await readFile(fullPath, "utf8"));
        return [[rel, content] as const];
      }
      return [];
    }),
  );

  for (const pairs of results) {
    for (const [key, value] of pairs) {
      files.set(key, value);
    }
  }
  return files;
}

async function readIfPresent(filePath: string): Promise<string | undefined> {
  try {
    return normalizeLineEndings(await readFile(filePath, "utf8"));
  } catch {
    return undefined;
  }
}

async function generateInto(document: string, outputDir: string): Promise<void> {
  const specPath = join(outputDir, "..", "openapi.json");
  await writeFile(specPath, document, "utf8");
  await createClient({
    input: specPath,
    output: {
      path: outputDir,
      clean: true,
    },
    plugins: ["@hey-api/client-fetch", "@hey-api/typescript", "@hey-api/sdk"],
    logs: { level: "silent" },
  });
}

function formatDisplayPath(key: string): string {
  return key === "../openapi.json" ? "src/core/api/openapi.json" : `src/core/api/generated/${key}`;
}

function findDiffs(
  expected: ReadonlyMap<string, string>,
  actual: ReadonlyMap<string, string>,
): string[] {
  const paths = new Set([...expected.keys(), ...actual.keys()]);
  const diffs: string[] = [];
  // Code-unit order keeps the output the same everywhere; localeCompare varies by locale.
  for (const path of [...paths].sort((a, b) => (a < b ? -1 : 1))) {
    if (expected.get(path) !== actual.get(path)) {
      diffs.push(path);
    }
  }
  return diffs;
}

async function main(): Promise<void> {
  const checkOnly = process.argv.includes("--check");
  const tempRoot = await mkdtemp(join(tmpdir(), "housekeeping-openapi-"));

  try {
    const tempOutputDir = join(tempRoot, "generated");
    const document = await fetchServerDocument();
    await generateInto(document, tempOutputDir);

    const expectedFiles = await collectFiles(tempOutputDir);
    expectedFiles.set("../openapi.json", document);

    const actualFiles = await collectFiles(GENERATED_DIR);
    const existingDocument = await readIfPresent(DOCUMENT_FILE);
    if (existingDocument !== undefined) {
      actualFiles.set("../openapi.json", existingDocument);
    }

    const changed = findDiffs(expectedFiles, actualFiles);

    if (checkOnly) {
      if (changed.length > 0) {
        const list = changed.map((path) => `  ${formatDisplayPath(path)}`).join("\n");
        console.error(
          [
            "The generated API client no longer matches the server:",
            list,
            "Run `pnpm --filter @housekeeping/web generate:api` and commit the result.",
          ].join("\n"),
        );
        process.exit(1);
      }
      console.log("The committed API client matches the server's OpenAPI document.");
      return;
    }

    if (changed.length === 0) {
      console.log("The API client is already up to date.");
      return;
    }

    await rm(GENERATED_DIR, { recursive: true, force: true });
    await Promise.all(
      [...expectedFiles.entries()].map(async ([relPath, content]) => {
        const targetPath =
          relPath === "../openapi.json" ? DOCUMENT_FILE : join(GENERATED_DIR, relPath);
        await mkdir(dirname(targetPath), { recursive: true });
        await writeFile(targetPath, content, "utf8");
      }),
    );

    const changedLines = changed.map((path) => `  ${formatDisplayPath(path)}`);
    console.log(["Regenerated:", ...changedLines].join("\n"));
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exit(1);
}
