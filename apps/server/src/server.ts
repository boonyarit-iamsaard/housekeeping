import { serve } from "@hono/node-server";
import { createAuth } from "@housekeeping/auth/config";
import { createDatabase } from "@housekeeping/database/connection";
import { createApp } from "./app.ts";
import { API_COOKIE_PREFIX, createAuthGateway } from "./core/auth/gateway.ts";
import { parseServerEnv } from "./core/env/config.ts";

const config = parseServerEnv(process.env);
const { db, close: closeDatabase } = createDatabase(config.databaseUrl);
const auth = createAuth({
  db,
  secret: config.authSecret,
  baseURL: config.authBaseUrl,
  trustedOrigins: config.clientOrigins,
  cookiePrefix: API_COOKIE_PREFIX,
  rateLimitEnabled: config.authRateLimitEnabled,
  signUpEnabled: config.signUpEnabled,
});
const app = createApp({
  auth: createAuthGateway(auth),
  signUpEnabled: config.signUpEnabled,
});

const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
  console.log(`Server listening on http://${config.host}:${info.port}`);
});

function handleShutdownSignal() {
  process.off("SIGTERM", handleShutdownSignal);
  process.off("SIGINT", handleShutdownSignal);
  server.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
  if ("closeIdleConnections" in server) {
    server.closeIdleConnections();
  }
}

process.on("SIGTERM", handleShutdownSignal);
process.on("SIGINT", handleShutdownSignal);
