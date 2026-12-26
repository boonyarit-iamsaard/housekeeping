import { createAuth } from "@housekeeping/auth/config";
import { setupTestDatabase } from "@housekeeping/database/testing";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";
import { API_COOKIE_PREFIX, createAuthGateway } from "./core/auth/gateway.ts";

const TEST_SECRET = "test-secret-that-is-at-least-32-characters-long";
const BASE_URL = "http://localhost:5000";
const CLIENT_ORIGIN = "http://localhost:4000";
const PASSWORD = "correct-horse-battery-staple";

const { committed } = setupTestDatabase();

let emailCounter = 0;

function uniqueEmail(label: string): string {
  emailCounter += 1;
  return `${label}-${process.pid}-${Date.now()}-${emailCounter}@test.local`;
}

function cookieHeaderFrom(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function createServerApp(signUpEnabled: boolean) {
  const db = committed();
  const auth = createAuth({
    db,
    secret: TEST_SECRET,
    baseURL: BASE_URL,
    trustedOrigins: [CLIENT_ORIGIN],
    cookiePrefix: API_COOKIE_PREFIX,
    rateLimitEnabled: false,
    signUpEnabled,
  });
  const app = createApp({
    auth: createAuthGateway(auth),
    clientOrigins: [CLIENT_ORIGIN],
    signUpEnabled,
    db,
  });
  app.get("/v1/probe", (c) => c.json({ ok: true }));
  return app;
}

interface JsonPostOptions {
  path: string;
  body: Record<string, unknown>;
  cookie?: string;
}

function jsonPost({ path, body, cookie }: Readonly<JsonPostOptions>): Request {
  const headers = new Headers({
    "content-type": "application/json",
    origin: CLIENT_ORIGIN,
  });
  if (cookie) {
    headers.set("cookie", cookie);
  }
  return new Request(`${BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("server auth integration", () => {
  it("reports sign-up closed and rejects sign-up when disabled", async () => {
    const app = createServerApp(false);

    const statusResponse = await app.request(`${BASE_URL}/sign-up`);
    expect(statusResponse.status).toBe(200);
    expect(await statusResponse.json()).toEqual({ signUp: "closed" });

    const signUpResponse = await app.request(
      jsonPost({
        path: "/api/auth/sign-up/email",
        body: { name: "Blocked", email: uniqueEmail("blocked"), password: PASSWORD },
      }),
    );
    expect(signUpResponse.ok).toBe(false);
  });

  it("supports sign-up, authenticated /v1/* access, sign-out, and sign-in", async () => {
    const app = createServerApp(true);
    const email = uniqueEmail("owner");

    const statusResponse = await app.request(`${BASE_URL}/sign-up`);
    expect(statusResponse.status).toBe(200);
    expect(await statusResponse.json()).toEqual({ signUp: "open" });

    const unauthResponse = await app.request(`${BASE_URL}/v1/probe`);
    expect(unauthResponse.status).toBe(401);

    const signUpResponse = await app.request(
      jsonPost({
        path: "/api/auth/sign-up/email",
        body: { name: "Owner", email, password: PASSWORD },
      }),
    );
    expect(signUpResponse.status).toBe(200);

    const setCookies = signUpResponse.headers.getSetCookie();
    expect(setCookies.length).toBeGreaterThan(0);
    for (const cookie of setCookies) {
      expect(cookie.startsWith(`${API_COOKIE_PREFIX}.`)).toBe(true);
      expect(cookie.toLowerCase()).not.toContain("domain=");
      expect(cookie.toLowerCase()).toContain("httponly");
    }

    const sessionCookie = cookieHeaderFrom(signUpResponse);
    const authedResponse = await app.request(`${BASE_URL}/v1/probe`, {
      headers: { cookie: sessionCookie },
    });
    expect(authedResponse.status).toBe(200);

    const signOutResponse = await app.request(
      jsonPost({ path: "/api/auth/sign-out", body: {}, cookie: sessionCookie }),
    );
    expect(signOutResponse.status).toBe(200);

    const afterSignOut = await app.request(`${BASE_URL}/v1/probe`, {
      headers: { cookie: sessionCookie },
    });
    expect(afterSignOut.status).toBe(401);

    const signInResponse = await app.request(
      jsonPost({
        path: "/api/auth/sign-in/email",
        body: { email, password: PASSWORD },
      }),
    );
    expect(signInResponse.status).toBe(200);
    const freshCookie = cookieHeaderFrom(signInResponse);
    const reauthed = await app.request(`${BASE_URL}/v1/probe`, {
      headers: { cookie: freshCookie },
    });
    expect(reauthed.status).toBe(200);
  });
});
