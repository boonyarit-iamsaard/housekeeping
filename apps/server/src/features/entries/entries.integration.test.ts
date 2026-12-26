import { createAuth } from "@housekeeping/auth/config";
import { setupTestDatabase } from "@housekeeping/database/testing";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.ts";
import { API_COOKIE_PREFIX, createAuthGateway } from "../../core/auth/gateway.ts";
import { PROBLEM_MEDIA_TYPE } from "../../core/http/problem-details.ts";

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

function createServerApp() {
  const db = committed();
  const auth = createAuth({
    db,
    secret: TEST_SECRET,
    baseURL: BASE_URL,
    trustedOrigins: [CLIENT_ORIGIN],
    cookiePrefix: API_COOKIE_PREFIX,
    rateLimitEnabled: false,
    signUpEnabled: true,
  });
  return createApp({
    auth: createAuthGateway(auth),
    clientOrigins: [CLIENT_ORIGIN],
    signUpEnabled: true,
    db,
  });
}

async function signUpAndGetCookie(app: ReturnType<typeof createServerApp>, label: string) {
  const response = await app.request(`${BASE_URL}/api/auth/sign-up/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: CLIENT_ORIGIN,
    },
    body: JSON.stringify({
      name: `User ${label}`,
      email: uniqueEmail(label),
      password: PASSWORD,
    }),
  });
  expect(response.status).toBe(200);
  return cookieHeaderFrom(response);
}

async function createEntryRequest(
  app: ReturnType<typeof createServerApp>,
  options: Readonly<{
    cookie: string;
    body: Record<string, unknown>;
    idempotencyKey?: string;
  }>,
) {
  const headers = new Headers({
    "content-type": "application/json",
    cookie: options.cookie,
  });
  if (options.idempotencyKey !== undefined) {
    headers.set("Idempotency-Key", options.idempotencyKey);
  }
  return app.request(`${BASE_URL}/v1/entries`, {
    method: "POST",
    headers,
    body: JSON.stringify(options.body),
  });
}

describe("entries and areas API integration", () => {
  it("lists seeded Personal and Work areas for the signed-in user", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "areas");

    const response = await app.request(`${BASE_URL}/v1/areas`, {
      headers: { cookie },
    });
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.items).toHaveLength(2);
    expect(data.items[0]).toMatchObject({ name: "Personal", isProtected: true });
    expect(data.items[1]).toMatchObject({ name: "Work", isProtected: false });
  });

  it("creates entries with defaults, enforces Idempotency-Key replay and 409 conflict", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "idem");
    const key = `capture-${Date.now()}`;

    const first = await createEntryRequest(app, {
      cookie,
      body: { title: "  Buy milk  " },
      idempotencyKey: key,
    });
    expect(first.status).toBe(201);
    const firstLocation = first.headers.get("location");
    const firstBody = await first.json();
    expect(firstLocation).toBe(`/v1/entries/${firstBody.id}`);
    expect(firstBody).toMatchObject({
      title: "Buy milk",
      body: "",
      type: "task",
      status: "open",
      area: { name: "Personal" },
      tags: [],
      date: null,
      time: null,
      deadline: null,
      closedAt: null,
    });

    // Identical retry replays exact 201 + Location + body without duplicating.
    const replay = await createEntryRequest(app, {
      cookie,
      body: { title: "Buy milk" },
      idempotencyKey: key,
    });
    expect(replay.status).toBe(201);
    expect(replay.headers.get("location")).toBe(firstLocation);
    expect(await replay.json()).toEqual(firstBody);

    // Same key with different payload returns 409 conflict.
    const conflict = await createEntryRequest(app, {
      cookie,
      body: { title: "Buy bread" },
      idempotencyKey: key,
    });
    expect(conflict.status).toBe(409);
    expect(conflict.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await conflict.json()).code).toBe("conflict");

    // Verify only one entry exists in Inbox.
    const inbox = await app.request(`${BASE_URL}/v1/entries?view=inbox`, {
      headers: { cookie },
    });
    expect((await inbox.json()).items).toHaveLength(1);

    // Blank Idempotency-Key returns 400 Problem Details rather than silently bypassing idempotency.
    const invalidKey = await createEntryRequest(app, {
      cookie,
      body: { title: "Should fail" },
      idempotencyKey: "   ",
    });
    expect(invalidKey.status).toBe(400);
    expect(invalidKey.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await invalidKey.json()).code).toBe("bad-request");

    // Concurrent identical requests with the same key both succeed with the same entry id.
    const concurrentKey = `concurrent-${Date.now()}`;
    const [c1, c2] = await Promise.all([
      createEntryRequest(app, {
        cookie,
        body: { title: "Concurrent capture" },
        idempotencyKey: concurrentKey,
      }),
      createEntryRequest(app, {
        cookie,
        body: { title: "Concurrent capture" },
        idempotencyKey: concurrentKey,
      }),
    ]);
    expect(c1.status).toBe(201);
    expect(c2.status).toBe(201);
    expect((await c1.json()).id).toBe((await c2.json()).id);
  });

  it("filters and sorts today, inbox, and computes live counts", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "views");
    const today = "2026-04-15";

    // Missing today query param on today view -> 400.
    const missingToday = await app.request(`${BASE_URL}/v1/entries?view=today`, {
      headers: { cookie },
    });
    expect(missingToday.status).toBe(400);
    expect(missingToday.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    // Create entries covering all Today / Inbox rules:
    // 1. Undated open task (Inbox)
    const inbox1 = await (
      await createEntryRequest(app, { cookie, body: { title: "Inbox first" } })
    ).json();
    const inbox2 = await (
      await createEntryRequest(app, { cookie, body: { title: "Inbox second" } })
    ).json();

    // 2. Waiting entry with deadline in 5 days (Today, top via deadline)
    await createEntryRequest(app, {
      cookie,
      body: { title: "Waiting urgent deadline", status: "waiting", deadline: "2026-04-20" },
    });

    // 3. Open task with overdue day date (10 days overdue -> Stale)
    await createEntryRequest(app, {
      cookie,
      body: { title: "Stale overdue task", date: "2026-04-05" },
    });

    // 4. Open task with past month-precision date (2026-03 ended 2026-03-31 -> 15 days overdue, Stale)
    await createEntryRequest(app, {
      cookie,
      body: { title: "Past month task", date: "2026-03" },
    });

    // 5. Open task with current month-precision date (NOT in Today)
    await createEntryRequest(app, {
      cookie,
      body: { title: "Current month task", date: "2026-04" },
    });

    // 6. Open note due yesterday (does NOT roll over to Today)
    await createEntryRequest(app, {
      cookie,
      body: { title: "Yesterday note", type: "note", date: "2026-04-14" },
    });

    // 7. Open note due today (IN Today, never overdue)
    await createEntryRequest(app, {
      cookie,
      body: { title: "Today note", type: "note", date: today },
    });

    // 8. Timed event today at 09:00 and untimed task today
    await createEntryRequest(app, {
      cookie,
      body: { title: "Today untimed task", date: today },
    });
    await createEntryRequest(app, {
      cookie,
      body: { title: "Morning event", type: "event", date: today, time: "09:00" },
    });

    // Verify Inbox (newest first)
    const inboxRes = await app.request(`${BASE_URL}/v1/entries?view=inbox`, {
      headers: { cookie },
    });
    expect(inboxRes.status).toBe(200);
    const inboxItems = (await inboxRes.json()).items;
    expect(inboxItems.map((item: { id: string }) => item.id)).toEqual([inbox2.id, inbox1.id]);

    // Verify Today order and filtering
    const todayRes = await app.request(`${BASE_URL}/v1/entries?view=today&today=${today}`, {
      headers: { cookie },
    });
    expect(todayRes.status).toBe(200);
    const todayItems = (await todayRes.json()).items;
    expect(todayItems.map((item: { title: string }) => item.title)).toEqual([
      "Waiting urgent deadline",
      "Past month task",
      "Stale overdue task",
      "Morning event",
      "Today note",
      "Today untimed task",
    ]);

    expect(todayItems[1]).toMatchObject({ daysOverdue: 15, isStale: true, date: "2026-03" });
    expect(todayItems[2]).toMatchObject({ daysOverdue: 10, isStale: true, date: "2026-04-05" });
    expect(todayItems[3]).toMatchObject({ daysOverdue: 0, isStale: false, time: "09:00" });
    expect(todayItems[4]).toMatchObject({ daysOverdue: null, isStale: false, type: "note" });

    // Verify live counts
    const countsRes = await app.request(`${BASE_URL}/v1/entries/counts?today=${today}`, {
      headers: { cookie },
    });
    expect(countsRes.status).toBe(200);
    expect(await countsRes.json()).toEqual({ inbox: 2, stale: 2 });
  });

  it("handles PATCH merge-patch rules, closedAt transitions, validation, delete, and ownership", async () => {
    const app = createServerApp();
    const ownerCookie = await signUpAndGetCookie(app, "patch-owner");
    const otherCookie = await signUpAndGetCookie(app, "patch-other");

    // 422 when creating with time on month-precision date
    const badCreate = await createEntryRequest(app, {
      cookie: ownerCookie,
      body: { title: "Bad time", date: "2026-05", time: "10:00" },
    });
    expect(badCreate.status).toBe(422);
    expect(badCreate.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await badCreate.json()).errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ pointer: "#/time" })]),
    );

    const created = await (
      await createEntryRequest(app, {
        cookie: ownerCookie,
        body: { title: "Dentist", type: "event", date: "2026-05-10", time: "14:30" },
      })
    ).json();

    // Another user cannot read, patch, or delete this entry.
    expect(
      (
        await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
          headers: { cookie: otherCookie },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json", cookie: otherCookie },
          body: JSON.stringify({ title: "Hijack" }),
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
          method: "DELETE",
          headers: { cookie: otherCookie },
        })
      ).status,
    ).toBe(404);

    // Explicit non-null time with month-precision date -> 422
    const badPatch = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: ownerCookie },
      body: JSON.stringify({ date: "2026-05", time: "14:30" }),
    });
    expect(badPatch.status).toBe(422);

    // Switching to month precision without specifying time auto-clears time.
    const monthPatch = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: ownerCookie },
      body: JSON.stringify({ date: "2026-05" }),
    });
    expect(monthPatch.status).toBe(200);
    expect(await monthPatch.json()).toMatchObject({ date: "2026-05", time: null });

    // Transition to done sets closedAt and preserves date.
    const donePatch = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: ownerCookie },
      body: JSON.stringify({ status: "done" }),
    });
    expect(donePatch.status).toBe(200);
    const doneBody = await donePatch.json();
    expect(doneBody.status).toBe("done");
    expect(doneBody.date).toBe("2026-05");
    expect(doneBody.closedAt).not.toBeNull();

    // Reopen clears closedAt.
    const reopenPatch = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: ownerCookie },
      body: JSON.stringify({ status: "open" }),
    });
    expect(reopenPatch.status).toBe(200);
    expect(await reopenPatch.json()).toMatchObject({ status: "open", closedAt: null });

    // Delete returns 204 and subsequent GET returns 404.
    const deleted = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "DELETE",
      headers: { cookie: ownerCookie },
    });
    expect(deleted.status).toBe(204);
    const afterDelete = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      headers: { cookie: ownerCookie },
    });
    expect(afterDelete.status).toBe(404);

    // Malformed UUID returns 404.
    const badId = await app.request(`${BASE_URL}/v1/entries/not-a-uuid`, {
      headers: { cookie: ownerCookie },
    });
    expect(badId.status).toBe(404);
  });
});
