import { defineConfig, devices } from "@playwright/test";

const appPort = Number(process.env.TEST_APP_PORT ?? 4100);
const apiPort = Number(process.env.TEST_API_PORT ?? 5100);
const baseURL = `http://localhost:${appPort}`;
const apiOrigin = `http://localhost:${apiPort}`;
const isCI = Boolean(process.env.CI);
const distDirectory = process.env.TEST_APP_DIST ?? "dist";

process.env.VITE_API_ORIGIN = apiOrigin;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: isCI ? 2 : 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: process.env.GITHUB_ACTIONS ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "node --import tsx tests/e2e/serve-api.ts",
      url: `${apiOrigin}/openapi.json`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        TEST_API_PORT: String(apiPort),
        TEST_CLIENT_ORIGIN: baseURL,
      },
      gracefulShutdown: { signal: "SIGTERM", timeout: 30_000 },
    },
    {
      command: isCI
        ? `node ./node_modules/vite/bin/vite.js preview --outDir "${distDirectory}" --port ${appPort} --strictPort`
        : `pnpm exec vite --port ${appPort} --strictPort`,
      url: baseURL,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        VITE_API_ORIGIN: apiOrigin,
      },
      gracefulShutdown: { signal: "SIGTERM", timeout: 15_000 },
    },
  ],
});
