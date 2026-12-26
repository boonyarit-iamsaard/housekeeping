import { areas } from "@housekeeping/database/domain";
import {
  DEFAULT_PERSONAL_AREA_NAME,
  DEFAULT_WORK_AREA_NAME,
  seedDefaultAreas,
} from "@housekeeping/database/seed-areas";
import { setupTestDatabase } from "@housekeeping/database/testing";
import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createAuth, DEFAULT_COOKIE_PREFIX, SESSION_EXPIRES_IN_SECONDS } from "./config.ts";
import { resetPassword } from "./password-reset.ts";
import { resolveSession } from "./session.ts";

const TEST_SECRET = "test-secret-that-is-at-least-32-characters-long";
const BASE_URL = "http://localhost:5000";
const CLIENT_ORIGIN = "http://localhost:4000";
const PASSWORD = "correct-horse-battery-staple";
const NEW_PASSWORD = "new-secure-password-123456";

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

interface JsonPostOptions {
  url: string;
  body: Record<string, unknown>;
  cookie?: string;
}

function jsonPost({ url, body, cookie }: Readonly<JsonPostOptions>): Request {
  const headers = new Headers({
    "content-type": "application/json",
    origin: CLIENT_ORIGIN,
  });
  if (cookie) {
    headers.set("cookie", cookie);
  }
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("packages/auth", () => {
  it("uses housekeeping cookie prefix and host-only cookies on sign-up, sign-in, and sign-out", async () => {
    const auth = createAuth({
      db: committed(),
      secret: TEST_SECRET,
      baseURL: BASE_URL,
      trustedOrigins: [CLIENT_ORIGIN],
      rateLimitEnabled: false,
    });
    const email = uniqueEmail("flow");

    const signUpResponse = await auth.handler(
      jsonPost({
        url: `${BASE_URL}/api/auth/sign-up/email`,
        body: { name: "Owner", email, password: PASSWORD },
      }),
    );
    expect(signUpResponse.status).toBe(200);

    const setCookies = signUpResponse.headers.getSetCookie();
    expect(setCookies.length).toBeGreaterThan(0);
    for (const cookie of setCookies) {
      expect(cookie.startsWith(`${DEFAULT_COOKIE_PREFIX}.`)).toBe(true);
      expect(cookie.toLowerCase()).not.toContain("domain=");
      expect(cookie.toLowerCase()).toContain("httponly");
    }

    const sessionCookie = cookieHeaderFrom(signUpResponse);
    const resolved = await resolveSession(auth, new Headers({ cookie: sessionCookie }));
    expect(resolved?.user.email).toBe(email);
    const remainingMs = (resolved?.expiresAt.getTime() ?? 0) - Date.now();
    const expectedMs = SESSION_EXPIRES_IN_SECONDS * 1000;
    expect(remainingMs).toBeGreaterThan(expectedMs - 60_000);
    expect(remainingMs).toBeLessThanOrEqual(expectedMs + 60_000);

    const signOutResponse = await auth.handler(
      jsonPost({ url: `${BASE_URL}/api/auth/sign-out`, body: {}, cookie: sessionCookie }),
    );
    expect(signOutResponse.status).toBe(200);
    expect(await resolveSession(auth, new Headers({ cookie: sessionCookie }))).toBeNull();

    const signInResponse = await auth.handler(
      jsonPost({
        url: `${BASE_URL}/api/auth/sign-in/email`,
        body: { email, password: PASSWORD },
      }),
    );
    expect(signInResponse.status).toBe(200);
    const freshCookie = cookieHeaderFrom(signInResponse);
    expect((await resolveSession(auth, new Headers({ cookie: freshCookie })))?.user.email).toBe(
      email,
    );
  });

  it("rejects sign-up when signUpEnabled is false", async () => {
    const auth = createAuth({
      db: committed(),
      secret: TEST_SECRET,
      baseURL: BASE_URL,
      trustedOrigins: [CLIENT_ORIGIN],
      rateLimitEnabled: false,
      signUpEnabled: false,
    });

    const response = await auth.handler(
      jsonPost({
        url: `${BASE_URL}/api/auth/sign-up/email`,
        body: { name: "Blocked", email: uniqueEmail("blocked"), password: PASSWORD },
      }),
    );
    expect(response.ok).toBe(false);
  });

  it("resets password and revokes existing sessions", async () => {
    const db = committed();
    const auth = createAuth({
      db,
      secret: TEST_SECRET,
      baseURL: BASE_URL,
      trustedOrigins: [CLIENT_ORIGIN],
      rateLimitEnabled: false,
    });
    const email = uniqueEmail("reset");

    const signUpResponse = await auth.handler(
      jsonPost({
        url: `${BASE_URL}/api/auth/sign-up/email`,
        body: { name: "Reset Owner", email, password: PASSWORD },
      }),
    );
    expect(signUpResponse.status).toBe(200);
    const oldCookie = cookieHeaderFrom(signUpResponse);

    const missing = await resetPassword({
      auth,
      db,
      email: uniqueEmail("missing"),
      password: NEW_PASSWORD,
    });
    expect(missing).toEqual({ ok: false, error: { code: "account-not-found" } });

    const tooShort = await resetPassword({
      auth,
      db,
      email,
      password: "short",
    });
    expect(tooShort).toEqual({ ok: false, error: { code: "password-too-short" } });

    const resetResult = await resetPassword({
      auth,
      db,
      email: email.toUpperCase(),
      password: NEW_PASSWORD,
    });
    expect(resetResult).toEqual({ ok: true, value: undefined });

    expect(await resolveSession(auth, new Headers({ cookie: oldCookie }))).toBeNull();

    const oldSignIn = await auth.handler(
      jsonPost({
        url: `${BASE_URL}/api/auth/sign-in/email`,
        body: { email, password: PASSWORD },
      }),
    );
    expect(oldSignIn.ok).toBe(false);

    const newSignIn = await auth.handler(
      jsonPost({
        url: `${BASE_URL}/api/auth/sign-in/email`,
        body: { email, password: NEW_PASSWORD },
      }),
    );
    expect(newSignIn.status).toBe(200);
  });

  it("idempotently seeds protected Personal and Work areas on user sign-up", async () => {
    const db = committed();
    const auth = createAuth({
      db,
      secret: TEST_SECRET,
      baseURL: BASE_URL,
      trustedOrigins: [CLIENT_ORIGIN],
      rateLimitEnabled: false,
    });
    const email = uniqueEmail("seed-areas");

    const signUpResponse = await auth.handler(
      jsonPost({
        url: `${BASE_URL}/api/auth/sign-up/email`,
        body: { name: "Seed Owner", email, password: PASSWORD },
      }),
    );
    expect(signUpResponse.status).toBe(200);

    const resolved = await resolveSession(
      auth,
      new Headers({ cookie: cookieHeaderFrom(signUpResponse) }),
    );
    expect(resolved).not.toBeNull();
    const userId = resolved?.user.id ?? "";

    // Calling the helper again must be a no-op (no duplicate rows, no error).
    await seedDefaultAreas(db, userId);

    const userAreas = await db
      .select({ name: areas.name, isProtected: areas.isProtected })
      .from(areas)
      .where(eq(areas.userId, userId))
      .orderBy(asc(areas.name));

    expect(userAreas).toEqual([
      { name: DEFAULT_PERSONAL_AREA_NAME, isProtected: true },
      { name: DEFAULT_WORK_AREA_NAME, isProtected: false },
    ]);
  });
});
