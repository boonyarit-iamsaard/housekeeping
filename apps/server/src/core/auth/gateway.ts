import type { Auth } from "@housekeeping/auth/config";
import { DEFAULT_COOKIE_PREFIX } from "@housekeeping/auth/config";
import type { Session } from "@housekeeping/auth/session";
import { resolveSession } from "@housekeeping/auth/session";
import type { Hono } from "hono";
import type { AppEnv } from "../http/request-context.ts";

/** Better Auth's managed routes live here, outside the `/v1` namespace. */
export const AUTH_ROUTE_PATTERN = "/api/auth/*";

export const API_COOKIE_PREFIX = DEFAULT_COOKIE_PREFIX;

export interface AuthGateway {
  handleRequest(request: Request): Promise<Response>;
  resolveSession(headers: Headers): Promise<Session | null>;
}

export function createAuthGateway(auth: Auth): AuthGateway {
  return {
    handleRequest(request) {
      return auth.handler(request);
    },
    resolveSession(headers) {
      return resolveSession(auth, headers);
    },
  };
}

export function registerAuthRoutes(app: Hono<AppEnv>, auth: AuthGateway): void {
  app.all(AUTH_ROUTE_PATTERN, (c) => auth.handleRequest(c.req.raw));
}
