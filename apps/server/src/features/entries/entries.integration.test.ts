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

  it("filters and sorts waiting, someday, and stale views with live count updates", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "triage-views");
    const today = "2026-04-15";

    // Missing today query param on stale view -> 400 Problem Details.
    const missingToday = await app.request(`${BASE_URL}/v1/entries?view=stale`, {
      headers: { cookie },
    });
    expect(missingToday.status).toBe(400);
    expect(missingToday.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    // Waiting entries (created in order; view returns newest first).
    const waitingOld = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Waiting first", status: "waiting", date: "2026-03-01" },
      })
    ).json();
    const waitingNew = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Waiting second", status: "waiting" },
      })
    ).json();

    // Someday entries (created in order; view returns newest first).
    const somedayOld = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Someday first", status: "someday", date: "2026-03-01" },
      })
    ).json();
    const somedayNew = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Someday second", status: "someday" },
      })
    ).json();

    // Stale candidates and exclusions for today = 2026-04-15 (threshold > 7 days overdue):
    // - 2026-03-20 -> 26d overdue (Stale, oldest)
    const staleOldest = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Oldest stale task", date: "2026-03-20" },
      })
    ).json();
    // - 2026-03 (month precision, ends 2026-03-31) -> 15d overdue (Stale, second)
    const staleMonth = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Past month stale event", type: "event", date: "2026-03" },
      })
    ).json();
    // - 2026-04-05 -> 10d overdue (Stale, third)
    const staleDay = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Ten day stale task", date: "2026-04-05", time: "09:30" },
      })
    ).json();
    // - 2026-04-07 -> 8d overdue (Stale boundary, fourth)
    const staleBoundary = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Eight day stale task", date: "2026-04-07" },
      })
    ).json();
    // Excluded: 7d overdue (not > 7), overdue Note, Done, Dropped.
    await createEntryRequest(app, {
      cookie,
      body: { title: "Seven day overdue task", date: "2026-04-08" },
    });
    await createEntryRequest(app, {
      cookie,
      body: { title: "Old overdue note", type: "note", date: "2026-03-01" },
    });
    await createEntryRequest(app, {
      cookie,
      body: { title: "Old done task", status: "done", date: "2026-03-01" },
    });
    await createEntryRequest(app, {
      cookie,
      body: { title: "Old dropped task", status: "dropped", date: "2026-03-01" },
    });

    // Verify Waiting view (newest first).
    const waitingRes = await app.request(`${BASE_URL}/v1/entries?view=waiting`, {
      headers: { cookie },
    });
    expect(waitingRes.status).toBe(200);
    const waitingItems = (await waitingRes.json()).items;
    expect(waitingItems.map((item: { id: string }) => item.id)).toEqual([
      waitingNew.id,
      waitingOld.id,
    ]);

    // Verify Someday view (newest first).
    const somedayRes = await app.request(`${BASE_URL}/v1/entries?view=someday`, {
      headers: { cookie },
    });
    expect(somedayRes.status).toBe(200);
    const somedayItems = (await somedayRes.json()).items;
    expect(somedayItems.map((item: { id: string }) => item.id)).toEqual([
      somedayNew.id,
      somedayOld.id,
    ]);

    // Verify Stale view (oldest overdue Date first).
    const staleRes = await app.request(`${BASE_URL}/v1/entries?view=stale&today=${today}`, {
      headers: { cookie },
    });
    expect(staleRes.status).toBe(200);
    const staleItems = (await staleRes.json()).items;
    expect(staleItems.map((item: { id: string }) => item.id)).toEqual([
      staleOldest.id,
      staleMonth.id,
      staleDay.id,
      staleBoundary.id,
    ]);
    expect(staleItems[0]).toMatchObject({ daysOverdue: 26, isStale: true });
    expect(staleItems[1]).toMatchObject({ daysOverdue: 15, isStale: true, date: "2026-03" });
    expect(staleItems[2]).toMatchObject({ daysOverdue: 10, isStale: true });
    expect(staleItems[3]).toMatchObject({ daysOverdue: 8, isStale: true });

    // Initial counts: 0 in Inbox, 4 Stale.
    const countsBefore = await (
      await app.request(`${BASE_URL}/v1/entries/counts?today=${today}`, {
        headers: { cookie },
      })
    ).json();
    expect(countsBefore).toEqual({ inbox: 0, stale: 4 });

    // Clearing date on a timed stale entry moves it to Inbox and auto-clears time.
    const cleared = await app.request(`${BASE_URL}/v1/entries/${staleDay.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ date: null }),
    });
    expect(cleared.status).toBe(200);
    expect(await cleared.json()).toMatchObject({ date: null, time: null });

    // Status transitions preserve date and update closedAt.
    const toWaiting = await (
      await app.request(`${BASE_URL}/v1/entries/${staleOldest.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ status: "waiting" }),
      })
    ).json();
    expect(toWaiting).toMatchObject({ status: "waiting", date: "2026-03-20", closedAt: null });

    const toSomeday = await (
      await app.request(`${BASE_URL}/v1/entries/${staleMonth.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ status: "someday" }),
      })
    ).json();
    expect(toSomeday).toMatchObject({ status: "someday", date: "2026-03", closedAt: null });

    const toDropped = await (
      await app.request(`${BASE_URL}/v1/entries/${staleBoundary.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ status: "dropped" }),
      })
    ).json();
    expect(toDropped).toMatchObject({ status: "dropped", date: "2026-04-07" });
    expect(toDropped.closedAt).not.toBeNull();

    // Live counts reflect all triaged entries: 1 in Inbox, 0 Stale.
    const countsAfter = await (
      await app.request(`${BASE_URL}/v1/entries/counts?today=${today}`, {
        headers: { cookie },
      })
    ).json();
    expect(countsAfter).toEqual({ inbox: 1, stale: 0 });

    // Reopening the dropped entry clears closedAt and restores Stale count to 1.
    const reopened = await (
      await app.request(`${BASE_URL}/v1/entries/${staleBoundary.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ status: "open" }),
      })
    ).json();
    expect(reopened).toMatchObject({ status: "open", date: "2026-04-07", closedAt: null });

    const countsReopened = await (
      await app.request(`${BASE_URL}/v1/entries/counts?today=${today}`, {
        headers: { cookie },
      })
    ).json();
    expect(countsReopened).toEqual({ inbox: 1, stale: 1 });
  });

  it("supports future-log view filtering, includeClosed toggle, and month-before-day ordering", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "future-log");
    const today = "2026-04-15";

    // Missing today returns 400 Problem Details.
    const missingToday = await app.request(`${BASE_URL}/v1/entries?view=future-log`, {
      headers: { cookie },
    });
    expect(missingToday.status).toBe(400);
    expect(missingToday.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await missingToday.json()).type).toBe("urn:housekeeping:problem:bad-request");

    // Invalid includeClosed returns 400.
    const badIncludeClosed = await app.request(
      `${BASE_URL}/v1/entries?view=future-log&today=${today}&includeClosed=maybe`,
      { headers: { cookie } },
    );
    expect(badIncludeClosed.status).toBe(400);

    // Excluded: previous month (day and month), undated Inbox, someday future-dated.
    await createEntryRequest(app, {
      cookie,
      body: { title: "Last month day", date: "2026-03-31" },
    });
    await createEntryRequest(app, {
      cookie,
      body: { title: "Last month precision", date: "2026-03" },
    });
    await createEntryRequest(app, {
      cookie,
      body: { title: "Inbox undated" },
    });
    await createEntryRequest(app, {
      cookie,
      body: { title: "Someday future", status: "someday", date: "2026-06" },
    });

    // Current month entries: month-precision before earlier day-precision.
    const aprilDay = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "April day entry", date: "2026-04-03" },
      })
    ).json();
    const aprilMonth = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "April month entry", date: "2026-04" },
      })
    ).json();

    // Same future month (2026-05): insert out of order to prove DB sort order.
    const mayTenth = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May 10 task", date: "2026-05-10" },
      })
    ).json();
    const mayFirstUntimed = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May 1 untimed waiting", status: "waiting", date: "2026-05-01" },
      })
    ).json();
    const mayFirstAfternoon = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May 1 14:00 event", type: "event", date: "2026-05-01", time: "14:00" },
      })
    ).json();
    const mayFirstMorning = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May 1 09:00 note", type: "note", date: "2026-05-01", time: "09:00" },
      })
    ).json();
    const mayMonthFirst = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May month goal 1", date: "2026-05" },
      })
    ).json();
    const mayMonthSecond = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May month goal 2", date: "2026-05" },
      })
    ).json();

    // Closed entries in future months.
    const mayDone = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May done", status: "done", date: "2026-05-05" },
      })
    ).json();
    const mayDropped = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "May dropped", status: "dropped", date: "2026-05" },
      })
    ).json();

    // Future year beyond 12-month horizon.
    const futureYear = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "2028 conference", date: "2028-02" },
      })
    ).json();

    // Default (omitted includeClosed) excludes Done and Dropped.
    const defaultRes = await app.request(`${BASE_URL}/v1/entries?view=future-log&today=${today}`, {
      headers: { cookie },
    });
    expect(defaultRes.status).toBe(200);
    const defaultItems = (await defaultRes.json()).items;
    expect(defaultItems.map((item: { id: string }) => item.id)).toEqual([
      aprilMonth.id,
      aprilDay.id,
      mayMonthFirst.id,
      mayMonthSecond.id,
      mayFirstMorning.id,
      mayFirstAfternoon.id,
      mayFirstUntimed.id,
      mayTenth.id,
      futureYear.id,
    ]);

    // Explicit includeClosed=false also excludes Done and Dropped.
    const explicitFalseRes = await app.request(
      `${BASE_URL}/v1/entries?view=future-log&today=${today}&includeClosed=false`,
      { headers: { cookie } },
    );
    expect(explicitFalseRes.status).toBe(200);
    expect((await explicitFalseRes.json()).items.map((item: { id: string }) => item.id)).toEqual([
      aprilMonth.id,
      aprilDay.id,
      mayMonthFirst.id,
      mayMonthSecond.id,
      mayFirstMorning.id,
      mayFirstAfternoon.id,
      mayFirstUntimed.id,
      mayTenth.id,
      futureYear.id,
    ]);

    // includeClosed=true includes Done and Dropped in canonical sort order.
    const includeClosedRes = await app.request(
      `${BASE_URL}/v1/entries?view=future-log&today=${today}&includeClosed=true`,
      { headers: { cookie } },
    );
    expect(includeClosedRes.status).toBe(200);
    const includeClosedItems = (await includeClosedRes.json()).items;
    expect(includeClosedItems.map((item: { id: string }) => item.id)).toEqual([
      aprilMonth.id,
      aprilDay.id,
      mayMonthFirst.id,
      mayMonthSecond.id,
      mayDropped.id,
      mayFirstMorning.id,
      mayFirstAfternoon.id,
      mayFirstUntimed.id,
      mayDone.id,
      mayTenth.id,
      futureYear.id,
    ]);
  });
});
