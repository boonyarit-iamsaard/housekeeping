import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";

const DEFAULT_PORT = 5000;
const DEFAULT_HOST = "0.0.0.0";

function readPort(raw: string | undefined): number {
  if (raw === undefined || raw === "") {
    return DEFAULT_PORT;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT: ${raw}`);
  }
  return parsed;
}

const port = readPort(process.env.PORT);
const hostname = process.env.HOST ?? DEFAULT_HOST;
const app = createApp();

const server = serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(`Server listening on http://${hostname}:${info.port}`);
});

function handleShutdownSignal() {
  process.off("SIGTERM", handleShutdownSignal);
  process.off("SIGINT", handleShutdownSignal);
  server.close(() => {
    process.exit(0);
  });
  if ("closeIdleConnections" in server) {
    server.closeIdleConnections();
  }
}

process.on("SIGTERM", handleShutdownSignal);
process.on("SIGINT", handleShutdownSignal);
