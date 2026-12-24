import { defineConfig, devices } from "@playwright/test";

const appPort = Number(process.env.TEST_APP_PORT ?? 4000);
const apiPort = Number(process.env.TEST_API_PORT ?? 5000);
const baseURL = `http://localhost:${appPort}`;
const apiOrigin = `http://localhost:${apiPort}`;

process.env.VITE_API_ORIGIN = apiOrigin;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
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
      command: `pnpm exec vite --port ${appPort} --strictPort`,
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
