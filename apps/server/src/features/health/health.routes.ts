import { Hono } from "hono";

export interface HealthResponse {
  status: "ok";
}

export const healthRoutes = new Hono().get("/health", (c) => {
  return c.json<HealthResponse>({ status: "ok" });
});
