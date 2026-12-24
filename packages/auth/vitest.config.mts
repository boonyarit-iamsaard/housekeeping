import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "integration",
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    hookTimeout: 60_000,
    testTimeout: 30_000,
    globalSetup: ["@housekeeping/database/testing/global-setup"],
    fileParallelism: false,
  },
});
