import { describe, expect, it } from "vitest";
import { createApp } from "../../app.ts";
import type { AuthGateway } from "../../core/auth/gateway.ts";

const stubAuth: AuthGateway = {
  handleRequest: async () => new Response(null, { status: 404 }),
  resolveSession: async () => null,
};

describe("GET /health", () => {
  it("returns 200 with ok status", async () => {
    const app = createApp({ auth: stubAuth, signUpEnabled: true });
    const response = await app.request("/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok" });
  });
});

describe("GET /sign-up", () => {
  it("reports open when sign-up is enabled", async () => {
    const app = createApp({ auth: stubAuth, signUpEnabled: true });
    const response = await app.request("/sign-up");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ signUp: "open" });
  });

  it("reports closed when sign-up is disabled", async () => {
    const app = createApp({ auth: stubAuth, signUpEnabled: false });
    const response = await app.request("/sign-up");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ signUp: "closed" });
  });
});

describe("/v1/* session guard", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const app = createApp({ auth: stubAuth, signUpEnabled: true });
    app.get("/v1/ping", (c) => c.json({ ok: true }));

    const response = await app.request("/v1/ping");
    expect(response.status).toBe(401);
  });
});
