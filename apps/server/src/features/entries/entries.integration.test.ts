import { createAuth } from "@housekeeping/auth/config";
import { setupTestDatabase } from "@housekeeping/database/testing";
import { describe, expect, it } from "vitest";
import type * as z from "zod";
import { createApp } from "../../app.ts";
import { API_COOKIE_PREFIX, createAuthGateway } from "../../core/auth/gateway.ts";
import { PROBLEM_MEDIA_TYPE } from "../../core/http/problem-details.ts";
import { areaListResponseSchema, areaSummarySchema } from "../areas/areas.routes.ts";
import { tagListResponseSchema } from "../tags/tags.routes.ts";
import {
  batchUpdateEntriesResponseSchema,
  entryCountsResponseSchema,
  entryListResponseSchema,
  entrySchema,
} from "./entries.schemas.ts";

async function parseJson<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await response.json());
}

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

describe("entries HTTP contract integration", () => {
  it("requires authentication for entries and counts endpoints", async () => {
    const app = createServerApp();

    const listRes = await app.request(`${BASE_URL}/v1/entries?view=inbox`);
    expect(listRes.status).toBe(401);
    expect(listRes.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    const countsRes = await app.request(`${BASE_URL}/v1/entries/counts?today=2026-04-15`);
    expect(countsRes.status).toBe(401);
    expect(countsRes.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
  });

  it("maps POST /v1/entries status codes, Location, Idempotency-Key header, and RFC 9457 errors", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "http-post");
    const otherCookie = await signUpAndGetCookie(app, "http-post-other");
    const key = `http-idem-${Date.now()}`;

    const first = await createEntryRequest(app, {
      cookie,
      body: { title: "  Buy milk  " },
      idempotencyKey: key,
    });
    expect(first.status).toBe(201);
    const firstLocation = first.headers.get("location");
    const firstBody = await parseJson(first, entrySchema);
    expect(firstLocation).toBe(`/v1/entries/${firstBody.id}`);

    // Replay returns identical 201 + Location + body.
    const replay = await createEntryRequest(app, {
      cookie,
      body: { title: "Buy milk" },
      idempotencyKey: key,
    });
    expect(replay.status).toBe(201);
    expect(replay.headers.get("location")).toBe(firstLocation);
    expect(await parseJson(replay, entrySchema)).toEqual(firstBody);

    // Payload mismatch returns 409 RFC 9457.
    const conflict = await createEntryRequest(app, {
      cookie,
      body: { title: "Buy bread" },
      idempotencyKey: key,
    });
    expect(conflict.status).toBe(409);
    expect(conflict.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await conflict.json()).code).toBe("conflict");

    // Blank Idempotency-Key returns 400 RFC 9457.
    const invalidKey = await createEntryRequest(app, {
      cookie,
      body: { title: "Should fail" },
      idempotencyKey: "   ",
    });
    expect(invalidKey.status).toBe(400);
    expect(invalidKey.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await invalidKey.json()).code).toBe("bad-request");

    // Invalid time/date pair returns 422 RFC 9457 with #/time pointer.
    const badTime = await createEntryRequest(app, {
      cookie,
      body: { title: "Bad time", date: "2026-05", time: "10:00" },
    });
    expect(badTime.status).toBe(422);
    expect(badTime.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await badTime.json()).errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ pointer: "#/time" })]),
    );

    // Foreign areaId returns 422 RFC 9457 with #/areaId pointer.
    const otherAreas = await parseJson(
      await app.request(`${BASE_URL}/v1/areas`, { headers: { cookie: otherCookie } }),
      areaListResponseSchema,
    );
    const foreignAreaId = otherAreas.items[0]?.id;
    const badArea = await createEntryRequest(app, {
      cookie,
      body: { title: "Foreign area", areaId: foreignAreaId },
    });
    expect(badArea.status).toBe(422);
    expect(badArea.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await badArea.json()).errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ pointer: "#/areaId" })]),
    );
  });

  it("validates GET/PATCH/DELETE /v1/entries contracts and RFC 9457 error shapes", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "http-crud");

    const created = await parseJson(
      await createEntryRequest(app, {
        cookie,
        body: { title: "Dentist", date: "2026-05-10", time: "14:30" },
      }),
      entrySchema,
    );

    // List and counts 200 shapes.
    const listRes = await app.request(`${BASE_URL}/v1/entries?view=inbox`, {
      headers: { cookie },
    });
    expect(listRes.status).toBe(200);
    await parseJson(listRes, entryListResponseSchema);

    const countsRes = await app.request(`${BASE_URL}/v1/entries/counts?today=2026-04-15`, {
      headers: { cookie },
    });
    expect(countsRes.status).toBe(200);
    await parseJson(countsRes, entryCountsResponseSchema);

    // Query parameter validation (400 RFC 9457).
    for (const qs of [
      "view=today",
      "view=stale",
      "view=future-log",
      "view=future-log&today=2026-04-15&includeClosed=maybe",
      "view=all&status=bogus",
      "view=all&limit=101",
      "view=all&cursor=not-valid",
      "view=inbox&q=tax",
      "view=inbox&status=open",
      "view=inbox&type=task",
      "view=inbox&sort=bogus&direction=asc",
      "view=inbox&sort=title&direction=up",
      "view=inbox&sort=title",
      "view=inbox&direction=asc",
      "view=all&sort=title&direction=asc",
      "view=future-log&today=2026-04-15&sort=title&direction=asc",
    ]) {
      const res = await app.request(`${BASE_URL}/v1/entries?${qs}`, { headers: { cookie } });
      expect(res.status, `Expected 400 for ${qs}`).toBe(400);
      expect(res.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    }

    // A cursor works only on the view that issued it.
    for (const title of ["Inbox one", "Inbox two"]) {
      await createEntryRequest(app, { cookie, body: { title } });
    }
    const inboxPage = await parseJson(
      await app.request(`${BASE_URL}/v1/entries?view=inbox&limit=1`, { headers: { cookie } }),
      entryListResponseSchema,
    );
    const inboxCursor = inboxPage.nextCursor ?? "";
    const nextInboxPage = await parseJson(
      await app.request(`${BASE_URL}/v1/entries?view=inbox&limit=1&cursor=${inboxCursor}`, {
        headers: { cookie },
      }),
      entryListResponseSchema,
    );
    expect(nextInboxPage.items.map((item) => item.title)).toEqual(["Inbox one"]);
    expect(nextInboxPage.nextCursor).toBeNull();

    // A sorted cursor works only with its own sort and direction.
    const sortedPage = await parseJson(
      await app.request(`${BASE_URL}/v1/entries?view=inbox&sort=title&direction=desc&limit=1`, {
        headers: { cookie },
      }),
      entryListResponseSchema,
    );
    expect(sortedPage.items.map((item) => item.title)).toEqual(["Inbox two"]);
    const sortedCursor = sortedPage.nextCursor ?? "";
    const nextSortedPage = await parseJson(
      await app.request(
        `${BASE_URL}/v1/entries?view=inbox&sort=title&direction=desc&cursor=${sortedCursor}`,
        { headers: { cookie } },
      ),
      entryListResponseSchema,
    );
    expect(nextSortedPage.items.map((item) => item.title)).toEqual(["Inbox one"]);
    const nulTitleCursor = Buffer.from(
      JSON.stringify({
        view: "inbox",
        sort: { column: "title", direction: "desc" },
        key: ["\0", "2026-02-20T00:00:00.000000Z", created.id],
      }),
    ).toString("base64url");

    // A well-formed payload holding a timestamp Postgres cannot cast is malformed too.
    const uncastableCursors = [
      "2026-02-30T00:00:00.000000Z",
      `2026-02-20T00:00:00.${"1".repeat(180)}Z`,
    ].map((timestamp) =>
      Buffer.from(JSON.stringify({ view: "inbox", key: [timestamp, created.id] })).toString(
        "base64url",
      ),
    );
    for (const qs of [
      `view=waiting&cursor=${inboxCursor}`,
      `view=all&cursor=${inboxCursor}`,
      `view=today&today=2026-04-15&cursor=${inboxCursor}`,
      ...uncastableCursors.map((cursor) => `view=inbox&cursor=${cursor}`),
      "view=inbox&cursor=not-valid",
      `view=inbox&cursor=${sortedCursor}`,
      `view=inbox&sort=title&direction=desc&cursor=${inboxCursor}`,
      `view=inbox&sort=title&direction=asc&cursor=${sortedCursor}`,
      `view=inbox&sort=area&direction=desc&cursor=${sortedCursor}`,
      `view=waiting&sort=title&direction=desc&cursor=${sortedCursor}`,
      `view=inbox&sort=title&direction=desc&cursor=${nulTitleCursor}`,
    ]) {
      const res = await app.request(`${BASE_URL}/v1/entries?${qs}`, { headers: { cookie } });
      expect(res.status, `Expected 400 for ${qs}`).toBe(400);
      expect((await res.json()).errors).toEqual([{ pointer: "#/cursor", code: "invalid-cursor" }]);
    }

    // GET / PATCH / DELETE 200 / 204 / 404 / 422 contracts.
    const getRes = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      headers: { cookie },
    });
    expect(getRes.status).toBe(200);
    await parseJson(getRes, entrySchema);

    const badId = await app.request(`${BASE_URL}/v1/entries/not-a-uuid`, {
      headers: { cookie },
    });
    expect(badId.status).toBe(404);
    expect(badId.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    const badPatch = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ date: "2026-05", time: "14:30" }),
    });
    expect(badPatch.status).toBe(422);
    expect(badPatch.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect((await badPatch.json()).errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ pointer: "#/time" })]),
    );

    const okPatch = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ status: "done" }),
    });
    expect(okPatch.status).toBe(200);
    expect((await parseJson(okPatch, entrySchema)).status).toBe("done");

    const delRes = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(delRes.status).toBe(204);

    const missingAfterDelete = await app.request(`${BASE_URL}/v1/entries/${created.id}`, {
      headers: { cookie },
    });
    expect(missingAfterDelete.status).toBe(404);
    expect(missingAfterDelete.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
  });
});

describe("areas and tags API integration", () => {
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

  it("creates, renames, protects Personal, and atomically reassigns entries on area delete", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "areas-crud");

    const listRes = await app.request(`${BASE_URL}/v1/areas`, { headers: { cookie } });
    expect(listRes.status).toBe(200);
    const initialAreas = (await parseJson(listRes, areaListResponseSchema)).items;
    const personal = initialAreas.find((a) => a.isProtected);
    expect(personal).toBeDefined();
    if (personal === undefined) {
      return;
    }

    // Reject blank name (422).
    const blankRes = await app.request(`${BASE_URL}/v1/areas`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "   " }),
    });
    expect(blankRes.status).toBe(422);

    // Create custom Area (trimmed).
    const createRes = await app.request(`${BASE_URL}/v1/areas`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "  Health  " }),
    });
    expect(createRes.status).toBe(201);
    const health = await parseJson(createRes, areaSummarySchema);
    expect(createRes.headers.get("Location")).toBe(`/v1/areas/${health.id}`);
    expect(health).toMatchObject({ name: "Health", isProtected: false });

    // Reject case-insensitive duplicate (409).
    const dupRes = await app.request(`${BASE_URL}/v1/areas`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "health" }),
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    // Rename custom Area (including case-only rename of itself).
    const caseRenameRes = await app.request(`${BASE_URL}/v1/areas/${health.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "HEALTH" }),
    });
    expect(caseRenameRes.status).toBe(200);
    expect((await caseRenameRes.json()).name).toBe("HEALTH");

    const renameRes = await app.request(`${BASE_URL}/v1/areas/${health.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "  Fitness  " }),
    });
    expect(renameRes.status).toBe(200);
    expect((await renameRes.json()).name).toBe("Fitness");

    // Reject rename to duplicate name (409).
    const dupRenameRes = await app.request(`${BASE_URL}/v1/areas/${health.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "work" }),
    });
    expect(dupRenameRes.status).toBe(409);

    // Block renaming Personal (409).
    const renamePersonalRes = await app.request(`${BASE_URL}/v1/areas/${personal.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "Life" }),
    });
    expect(renamePersonalRes.status).toBe(409);

    // Block deleting Personal (409).
    const deletePersonalRes = await app.request(`${BASE_URL}/v1/areas/${personal.id}`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(deletePersonalRes.status).toBe(409);

    // 404 on malformed or unknown id.
    const badIdRes = await app.request(`${BASE_URL}/v1/areas/not-a-uuid`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "Other" }),
    });
    expect(badIdRes.status).toBe(404);

    // Create two entries in Fitness and verify delete atomically reassigns them to Personal.
    const e1 = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Morning run", areaId: health.id },
      })
    ).json();
    const e2 = await (
      await createEntryRequest(app, {
        cookie,
        body: { title: "Annual checkup", areaId: health.id },
      })
    ).json();

    const deleteRes = await app.request(`${BASE_URL}/v1/areas/${health.id}`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(deleteRes.status).toBe(200);
    expect(await deleteRes.json()).toEqual({
      deletedId: health.id,
      reassignedToAreaId: personal.id,
      reassignedCount: 2,
    });

    const fetched1 = await (
      await app.request(`${BASE_URL}/v1/entries/${e1.id}`, { headers: { cookie } })
    ).json();
    const fetched2 = await (
      await app.request(`${BASE_URL}/v1/entries/${e2.id}`, { headers: { cookie } })
    ).json();
    expect(fetched1.area.id).toBe(personal.id);
    expect(fetched2.area.id).toBe(personal.id);

    // Deleting an empty area returns reassignedCount: 0.
    const emptyArea = await (
      await app.request(`${BASE_URL}/v1/areas`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ name: "Finance" }),
      })
    ).json();
    const deleteEmptyRes = await app.request(`${BASE_URL}/v1/areas/${emptyArea.id}`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(deleteEmptyRes.status).toBe(200);
    expect(await deleteEmptyRes.json()).toEqual({
      deletedId: emptyArea.id,
      reassignedToAreaId: personal.id,
      reassignedCount: 0,
    });
  });

  it("manages tags CRUD and atomically upserts/replaces entry tags", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "tags-crud");

    // Create entry with duplicate/whitespace tags (case-insensitive).
    const e1Res = await createEntryRequest(app, {
      cookie,
      body: { title: "Buy milk", tags: ["  Errands ", "errands", "Home"] },
    });
    expect(e1Res.status).toBe(201);
    const e1 = await parseJson(e1Res, entrySchema);
    expect(e1.tags.map((t) => t.name)).toEqual(["Errands", "Home"]);
    const errandsTagId = e1.tags[0]?.id;
    const homeTagId = e1.tags[1]?.id;

    // Second entry reusing "ERRANDS" shares the existing tag id without duplicating.
    const e2Res = await createEntryRequest(app, {
      cookie,
      body: { title: "Pick up parcel", tags: ["ERRANDS"] },
    });
    expect(e2Res.status).toBe(201);
    const e2 = await parseJson(e2Res, entrySchema);
    expect(e2.tags).toEqual([{ id: errandsTagId, name: "Errands" }]);

    // List tags returns both tags sorted alphabetically ignoring case.
    const listTagsRes = await app.request(`${BASE_URL}/v1/tags`, { headers: { cookie } });
    expect(listTagsRes.status).toBe(200);
    const tagsList = (await parseJson(listTagsRes, tagListResponseSchema)).items;
    expect(tagsList.map((t) => t.name)).toEqual(["Errands", "Home"]);

    // PATCH entry without tags preserves existing tags.
    const keepTagsRes = await app.request(`${BASE_URL}/v1/entries/${e1.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ title: "Buy oat milk" }),
    });
    expect(keepTagsRes.status).toBe(200);
    expect((await keepTagsRes.json()).tags.map((t: { name: string }) => t.name)).toEqual([
      "Errands",
      "Home",
    ]);

    // PATCH entry with tags replaces entry_tags atomically.
    const replaceRes = await app.request(`${BASE_URL}/v1/entries/${e1.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ tags: ["Groceries"] }),
    });
    expect(replaceRes.status).toBe(200);
    expect((await replaceRes.json()).tags.map((t: { name: string }) => t.name)).toEqual([
      "Groceries",
    ]);

    // PATCH entry with empty tags clears them.
    const clearRes = await app.request(`${BASE_URL}/v1/entries/${e1.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ tags: [] }),
    });
    expect(clearRes.status).toBe(200);
    expect((await clearRes.json()).tags).toEqual([]);

    // Rename tag via PATCH /v1/tags/:id; conflict on duplicate (409).
    const dupTagRes = await app.request(`${BASE_URL}/v1/tags/${homeTagId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "errands" }),
    });
    expect(dupTagRes.status).toBe(409);

    const renameTagRes = await app.request(`${BASE_URL}/v1/tags/${errandsTagId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "Outside" }),
    });
    expect(renameTagRes.status).toBe(200);
    expect((await renameTagRes.json()).name).toBe("Outside");

    // Delete tag cascades from entry_tags.
    const delTagRes = await app.request(`${BASE_URL}/v1/tags/${errandsTagId}`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(delTagRes.status).toBe(204);

    const e2AfterRes = await app.request(`${BASE_URL}/v1/entries/${e2.id}`, {
      headers: { cookie },
    });
    expect(e2AfterRes.status).toBe(200);
    expect((await e2AfterRes.json()).tags).toEqual([]);

    const delMissingRes = await app.request(`${BASE_URL}/v1/tags/${errandsTagId}`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(delMissingRes.status).toBe(404);
  });

  it("PATCH /v1/entries/batch updates entries atomically and enforces auth, ownership, limits, and rollback", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "http-batch");
    const otherCookie = await signUpAndGetCookie(app, "http-batch-other");

    // 401 when unauthenticated.
    const unauthRes = await app.request(`${BASE_URL}/v1/entries/batch`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: [{ id: "00000000-0000-0000-0000-000000000000", status: "done" }],
      }),
    });
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    const e1Res = await createEntryRequest(app, {
      cookie,
      body: { title: "Batch one", date: "2026-04-15" },
    });
    const e2Res = await createEntryRequest(app, {
      cookie,
      body: { title: "Batch two", date: "2026-04-16", time: "09:00" },
    });
    const otherRes = await createEntryRequest(app, {
      cookie: otherCookie,
      body: { title: "Other batch entry" },
    });
    expect(e1Res.status).toBe(201);
    expect(e2Res.status).toBe(201);
    expect(otherRes.status).toBe(201);

    const e1 = await parseJson(e1Res, entrySchema);
    const e2 = await parseJson(e2Res, entrySchema);
    const other = await parseJson(otherRes, entrySchema);

    // 200 updates multiple entries in one transaction.
    const okRes = await app.request(`${BASE_URL}/v1/entries/batch`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        items: [
          { id: e1.id, status: "waiting", date: "2026-04-20", time: "15:30" },
          { id: e2.id, status: "done", date: null, time: null },
        ],
      }),
    });
    expect(okRes.status).toBe(200);
    const okBody = await parseJson(okRes, batchUpdateEntriesResponseSchema);
    expect(okBody.items).toHaveLength(2);
    expect(okBody.items[0]?.status).toBe("waiting");
    expect(okBody.items[0]?.date).toBe("2026-04-20");
    expect(okBody.items[0]?.time).toBe("15:30");
    expect(okBody.items[1]?.status).toBe("done");
    expect(okBody.items[1]?.date).toBeNull();
    expect(okBody.items[1]?.closedAt).not.toBeNull();

    // 404 when any entry belongs to another user, rolling back earlier items.
    const crossUserRes = await app.request(`${BASE_URL}/v1/entries/batch`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        items: [
          { id: e1.id, status: "dropped" },
          { id: other.id, status: "done" },
        ],
      }),
    });
    expect(crossUserRes.status).toBe(404);
    expect(crossUserRes.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    // 422 on invalid-time-date, rolling back earlier items.
    const invalidTimeRes = await app.request(`${BASE_URL}/v1/entries/batch`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        items: [
          { id: e1.id, status: "dropped" },
          { id: e2.id, time: "11:00" },
        ],
      }),
    });
    expect(invalidTimeRes.status).toBe(422);
    const invalidTimeProblem = await invalidTimeRes.json();
    expect(invalidTimeProblem.errors).toEqual([
      { pointer: "#/items/1/time", code: "invalid-time-date" },
    ]);

    // Verify e1 was not modified by either failed batch.
    const e1AfterRes = await app.request(`${BASE_URL}/v1/entries/${e1.id}`, {
      headers: { cookie },
    });
    expect((await parseJson(e1AfterRes, entrySchema)).status).toBe("waiting");

    // 422 on empty batch, > 500 items, and duplicate ids.
    const emptyRes = await app.request(`${BASE_URL}/v1/entries/batch`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ items: [] }),
    });
    expect(emptyRes.status).toBe(422);

    const tooManyRes = await app.request(`${BASE_URL}/v1/entries/batch`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        items: Array.from({ length: 501 }, (_, idx) => ({
          id: `00000000-0000-0000-0000-${String(idx).padStart(12, "0")}`,
          status: "done",
        })),
      }),
    });
    expect(tooManyRes.status).toBe(422);

    const dupRes = await app.request(`${BASE_URL}/v1/entries/batch`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({
        items: [
          { id: e1.id, status: "open" },
          { id: e1.id, status: "done" },
        ],
      }),
    });
    expect(dupRes.status).toBe(422);
    const dupProblem = await dupRes.json();
    expect(dupProblem.errors).toEqual([{ pointer: "#/items/1/id", code: "duplicate-id" }]);
  });

  it("validates and serves GET /v1/entries?view=calendar", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "http-calendar");

    const createRes = await createEntryRequest(app, {
      cookie,
      body: { title: "Calendar HTTP task", date: "2026-04-15" },
    });
    expect(createRes.status).toBe(201);

    const okRes = await app.request(
      `${BASE_URL}/v1/entries?view=calendar&start=2026-03-30&end=2026-05-03&today=2026-04-15`,
      { headers: { cookie } },
    );
    expect(okRes.status).toBe(200);
    const okBody = await parseJson(okRes, entryListResponseSchema);
    expect(okBody.items.map((item) => item.title)).toEqual(["Calendar HTTP task"]);

    // Missing start/end -> 400
    const missingRange = await app.request(`${BASE_URL}/v1/entries?view=calendar`, {
      headers: { cookie },
    });
    expect(missingRange.status).toBe(400);

    // end < start -> 400
    const invertedRange = await app.request(
      `${BASE_URL}/v1/entries?view=calendar&start=2026-04-15&end=2026-04-10`,
      { headers: { cookie } },
    );
    expect(invertedRange.status).toBe(400);

    // > 42 days -> 400
    const tooWideRange = await app.request(
      `${BASE_URL}/v1/entries?view=calendar&start=2026-03-01&end=2026-04-12`,
      { headers: { cookie } },
    );
    expect(tooWideRange.status).toBe(400);

    // start/end on non-calendar view -> 400
    const wrongViewRange = await app.request(
      `${BASE_URL}/v1/entries?view=inbox&start=2026-04-01&end=2026-04-30`,
      { headers: { cookie } },
    );
    expect(wrongViewRange.status).toBe(400);
  });

  it("validates and serves the closed-time filters of GET /v1/entries?view=all", async () => {
    const app = createServerApp();
    const cookie = await signUpAndGetCookie(app, "http-closed");
    const createRes = await createEntryRequest(app, {
      cookie,
      body: { title: "Closed HTTP task", status: "done" },
    });
    const { closedAt } = await parseJson(createRes, entrySchema);
    if (closedAt === null) {
      throw new Error("Expected a Done entry to have closedAt");
    }

    async function list(query: string) {
      return app.request(`${BASE_URL}/v1/entries?${query}`, { headers: { cookie } });
    }

    const fromRes = await list(`view=all&closedFrom=${closedAt}`);
    expect(fromRes.status).toBe(200);
    const fromBody = await parseJson(fromRes, entryListResponseSchema);
    expect(fromBody.items.map((item) => item.title)).toEqual(["Closed HTTP task"]);

    const beforeRes = await list(`view=all&closedBefore=${closedAt}`);
    expect(beforeRes.status).toBe(200);
    expect((await parseJson(beforeRes, entryListResponseSchema)).items).toEqual([]);

    for (const query of [
      "view=all&closedFrom=2026-04-29",
      "view=all&closedFrom=2026-04-29T00:00:00",
      "view=all&closedBefore=2026-02-30T00:00:00Z",
      // Postgres has no year 0.
      "view=all&closedFrom=0000-01-01T00:00:00Z",
      "view=all&closedFrom=2026-04-30T00:00:00Z&closedBefore=2026-04-29T00:00:00Z",
      "view=all&closedFrom=2026-04-29T00:00:00Z&closedBefore=2026-04-29T00:00:00Z",
      "view=today&today=2026-04-29&closedFrom=2026-04-29T00:00:00Z",
      "view=inbox&closedBefore=2026-04-29T00:00:00Z",
    ]) {
      const response = await list(query);
      expect(response.status, query).toBe(400);
      expect(response.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    }
  });
});
