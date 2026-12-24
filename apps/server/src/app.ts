import { Hono } from "hono";
import type { AuthGateway } from "./core/auth/gateway.ts";
import { registerAuthRoutes } from "./core/auth/gateway.ts";
import { requireSession } from "./core/auth/session.ts";
import { healthRoutes } from "./features/health/health.routes.ts";
import { createSignUpRoutes } from "./features/sign-up/sign-up.routes.ts";

export interface AppOptions {
  auth: AuthGateway;
  signUpEnabled: boolean;
}

export function createApp({ auth, signUpEnabled }: Readonly<AppOptions>): Hono {
  const app = new Hono();
  app.route("/", healthRoutes);
  app.route("/", createSignUpRoutes({ signUpEnabled }));
  registerAuthRoutes(app, auth);
  app.use("/v1/*", requireSession(auth));
  return app;
}
