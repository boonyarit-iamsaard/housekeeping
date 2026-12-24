import type { Session } from "@housekeeping/auth/session";
import { createMiddleware } from "hono/factory";
import type { AuthGateway } from "./gateway.ts";

export interface AuthenticatedVariables {
  session: Session;
}

export interface AuthenticatedEnv {
  Variables: AuthenticatedVariables;
}

export function requireSession(auth: AuthGateway) {
  return createMiddleware<AuthenticatedEnv>(async (c, next) => {
    const session = await auth.resolveSession(c.req.raw.headers);
    if (session === null) {
      return c.json(
        {
          type: "urn:housekeeping:problem:unauthenticated",
          title: "Unauthenticated",
          status: 401,
        },
        401,
        { "content-type": "application/problem+json" },
      );
    }
    c.set("session", session);
    await next();
  });
}
