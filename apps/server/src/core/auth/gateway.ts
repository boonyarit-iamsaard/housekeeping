import type { Auth } from "@housekeeping/auth/config";
import type { Session } from "@housekeeping/auth/session";
import { resolveSession } from "@housekeeping/auth/session";
import type { Hono } from "hono";

/** Better Auth's managed routes live here, outside the `/v1` namespace. */
export const AUTH_ROUTE_PATTERN = "/api/auth/*";

export const API_COOKIE_PREFIX = "housekeeping";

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

export function registerAuthRoutes(app: Hono, auth: AuthGateway): void {
  app.all(AUTH_ROUTE_PATTERN, (c) => auth.handleRequest(c.req.raw));
}
