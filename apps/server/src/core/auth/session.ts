import type { Session } from "@housekeeping/auth/session";
import { createMiddleware } from "hono/factory";
import { createProblemResponse, getProblemOptionsForStatus } from "../http/problem-details.ts";
import type { AppEnv, RequestContextVariables } from "../http/request-context.ts";
import type { AuthGateway } from "./gateway.ts";

export interface AuthenticatedVariables extends RequestContextVariables {
  session: Session;
}

export interface AuthenticatedEnv extends AppEnv {
  Variables: AuthenticatedVariables;
}

export function requireSession(auth: AuthGateway) {
  return createMiddleware<AuthenticatedEnv>(async (c, next) => {
    const session = await auth.resolveSession(c.req.raw.headers);
    if (session === null) {
      return createProblemResponse(c, getProblemOptionsForStatus(401));
    }
    c.set("session", session);
    await next();
  });
}
