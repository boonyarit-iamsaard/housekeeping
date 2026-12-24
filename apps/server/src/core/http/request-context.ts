import { randomUUID } from "node:crypto";
import type { Context, Next } from "hono";

export const REQUEST_ID_HEADER = "X-Request-Id";

export interface RequestContextVariables {
  requestId: string;
}

export interface AppEnv {
  Variables: RequestContextVariables;
}

export async function requestContextMiddleware(c: Context<AppEnv>, next: Next): Promise<void> {
  const requestId = randomUUID();
  c.set("requestId", requestId);

  try {
    await next();
  } finally {
    c.header(REQUEST_ID_HEADER, requestId);
  }
}
