import { describe, expect, it } from "vitest";
import { createUnitTestApp } from "../../testing/create-unit-test-app.ts";

describe("GET /health", () => {
  it("returns 200 with ok status", async () => {
    const app = createUnitTestApp({ signUpEnabled: true });
    const response = await app.request("/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok" });
  });
});

describe("GET /sign-up", () => {
  it("reports open when sign-up is enabled", async () => {
    const app = createUnitTestApp({ signUpEnabled: true });
    const response = await app.request("/sign-up");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ signUp: "open" });
  });

  it("reports closed when sign-up is disabled", async () => {
    const app = createUnitTestApp({ signUpEnabled: false });
    const response = await app.request("/sign-up");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ signUp: "closed" });
  });
});

describe("/v1/* session guard", () => {
  it("rejects unauthenticated requests with 401 Problem Details", async () => {
    const app = createUnitTestApp({ signUpEnabled: true });
    app.get("/v1/ping", (c) => c.json({ ok: true }));

    const response = await app.request("/v1/ping");
    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(await response.json()).toMatchObject({
      type: "urn:housekeeping:problem:unauthenticated",
      status: 401,
      code: "unauthenticated",
    });
  });
});
