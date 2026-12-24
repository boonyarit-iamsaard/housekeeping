import type { Hono } from "hono";
import { createApp } from "../app.ts";
import type { AuthGateway } from "../core/auth/gateway.ts";
import type { AppEnv } from "../core/http/request-context.ts";

export const TEST_CLIENT_ORIGIN = "http://localhost:4000";

/** An auth gateway that serves nothing and never resolves a session. */
export const anonymousAuthGateway: AuthGateway = {
  handleRequest() {
    return Promise.resolve(new Response(null, { status: 404 }));
  },
  resolveSession() {
    return Promise.resolve(null);
  },
};

export interface UnitTestAppOptions {
  auth?: AuthGateway;
  clientOrigins?: readonly string[];
  signUpEnabled?: boolean;
}

export function createUnitTestApp({
  auth = anonymousAuthGateway,
  clientOrigins = [TEST_CLIENT_ORIGIN],
  signUpEnabled = true,
}: Readonly<UnitTestAppOptions> = {}): Hono<AppEnv> {
  return createApp({
    auth,
    clientOrigins,
    signUpEnabled,
  });
}
