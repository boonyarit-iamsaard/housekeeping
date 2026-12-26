import type { Database } from "@housekeeping/database/connection";
import { Hono } from "hono";
import type { AuthGateway } from "./core/auth/gateway.ts";
import { registerAuthRoutes } from "./core/auth/gateway.ts";
import { requireSession } from "./core/auth/session.ts";
import { createCorsMiddleware } from "./core/http/cors.ts";
import { errorBoundaryMiddleware, handleRequestError } from "./core/http/error-handler.ts";
import { registerOpenApiDocument } from "./core/http/openapi.ts";
import { createProblemResponse, getProblemOptionsForStatus } from "./core/http/problem-details.ts";
import type { AppEnv } from "./core/http/request-context.ts";
import { requestContextMiddleware } from "./core/http/request-context.ts";
import { createAreasRoutes } from "./features/areas/areas.routes.ts";
import { createEntriesRoutes } from "./features/entries/entries.routes.ts";
import { healthRoutes } from "./features/health/health.routes.ts";
import { createSignUpRoutes } from "./features/sign-up/sign-up.routes.ts";
import { createTagsRoutes } from "./features/tags/tags.routes.ts";

export interface AppOptions {
  auth: AuthGateway;
  clientOrigins: readonly string[];
  signUpEnabled: boolean;
  db?: Database;
}

export function createApp({
  auth,
  clientOrigins,
  signUpEnabled,
  db,
}: Readonly<AppOptions>): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use(requestContextMiddleware);
  app.use(errorBoundaryMiddleware);
  app.use(createCorsMiddleware(clientOrigins));

  app.notFound((c) => createProblemResponse(c, getProblemOptionsForStatus(404)));
  app.onError(handleRequestError);

  app.route("/", healthRoutes);
  app.route("/", createSignUpRoutes({ signUpEnabled }));
  registerAuthRoutes(app, auth);

  app.use("/v1/*", requireSession(auth));
  app.route("/v1/areas", createAreasRoutes(db));
  app.route("/v1/entries", createEntriesRoutes(db));
  app.route("/v1/tags", createTagsRoutes(db));

  registerOpenApiDocument(app);

  return app;
}
