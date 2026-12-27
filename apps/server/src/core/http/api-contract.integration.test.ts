import { createAuth } from "@housekeeping/auth/config";
import { setupTestDatabase } from "@housekeeping/database/testing";
import { Validator } from "@seriousme/openapi-schema-validator";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.ts";
import { healthResponseSchema } from "../../features/health/health.routes.ts";
import { signUpResponseSchema } from "../../features/sign-up/sign-up.routes.ts";
import {
  documentedOperation,
  documentedSchemaRef,
  fetchDocument,
  publishedOperationIds,
} from "../../testing/openapi-document.ts";
import { API_COOKIE_PREFIX, createAuthGateway } from "../auth/gateway.ts";
import { PROBLEM_MEDIA_TYPE, problemDetailsSchema } from "./problem-details.ts";
import { REQUEST_ID_HEADER } from "./request-context.ts";

const TEST_SECRET = "test-secret-that-is-at-least-32-characters-long";
const BASE_URL = "http://localhost:5000";
const CLIENT_ORIGINS = ["http://localhost:4000", "https://app.example.com"];

const { committed } = setupTestDatabase();

function createIntegrationApp() {
  const db = committed();
  const auth = createAuth({
    db,
    secret: TEST_SECRET,
    baseURL: BASE_URL,
    trustedOrigins: CLIENT_ORIGINS,
    cookiePrefix: API_COOKIE_PREFIX,
    rateLimitEnabled: false,
    signUpEnabled: true,
  });
  const app = createApp({
    auth: createAuthGateway(auth),
    clientOrigins: CLIENT_ORIGINS,
    signUpEnabled: true,
    db,
  });
  app.get("/v1/probe", (c) => c.json({ ok: true }));
  return app;
}

describe("API contract integration", () => {
  it("serves documented responses, request IDs, CORS headers, and Problem Details", async () => {
    const app = createIntegrationApp();
    const document = await fetchDocument(app, BASE_URL);

    expect(document.openapi).toBe("3.1.0");
    const validation = await new Validator().validate(document);
    expect(validation.valid).toBe(true);
    expect(publishedOperationIds(document).sort()).toEqual([
      "batchUpdateEntries",
      "createArea",
      "createEntry",
      "deleteArea",
      "deleteEntry",
      "deleteTag",
      "getEntry",
      "getEntryCounts",
      "getHealth",
      "getSignUpStatus",
      "listAreas",
      "listEntries",
      "listTags",
      "updateArea",
      "updateEntry",
      "updateTag",
    ]);

    const healthResponse = await app.request(`${BASE_URL}/health`, {
      headers: { Origin: CLIENT_ORIGINS[0] },
    });
    expect(healthResponse.status).toBe(200);
    expect(healthResponse.headers.get(REQUEST_ID_HEADER)).toBeTruthy();
    expect(healthResponse.headers.get("access-control-allow-origin")).toBe(CLIENT_ORIGINS[0]);
    expect(healthResponse.headers.get("access-control-allow-credentials")).toBe("true");
    const healthOp = documentedOperation(document, { method: "get", path: "/health" });
    expect(documentedSchemaRef(healthOp, { status: "200", mediaType: "application/json" })).toBe(
      "#/components/schemas/HealthResponse",
    );
    expect(healthResponseSchema.safeParse(await healthResponse.json()).success).toBe(true);

    const signUpResponse = await app.request(`${BASE_URL}/sign-up`);
    expect(signUpResponse.status).toBe(200);
    expect(signUpResponse.headers.get(REQUEST_ID_HEADER)).toBeTruthy();
    const signUpOp = documentedOperation(document, { method: "get", path: "/sign-up" });
    expect(documentedSchemaRef(signUpOp, { status: "200", mediaType: "application/json" })).toBe(
      "#/components/schemas/SignUpStatus",
    );
    expect(signUpResponseSchema.safeParse(await signUpResponse.json()).success).toBe(true);

    const listEntriesOp = documentedOperation(document, { method: "get", path: "/v1/entries" });
    const viewParam = listEntriesOp.parameters?.find(
      (param) => param.in === "query" && param.name === "view",
    );
    expect(viewParam?.schema?.enum).toEqual([
      "today",
      "inbox",
      "waiting",
      "someday",
      "stale",
      "calendar",
      "future-log",
      "all",
    ]);
    for (const name of [
      "start",
      "end",
      "q",
      "status",
      "type",
      "areaId",
      "tagId",
      "cursor",
      "limit",
    ]) {
      const param = listEntriesOp.parameters?.find((p) => p.in === "query" && p.name === name);
      expect(param, `Expected query param ${name}`).toBeDefined();
    }
    const includeClosedParam = listEntriesOp.parameters?.find(
      (param) => param.in === "query" && param.name === "includeClosed",
    );
    expect(includeClosedParam?.schema).toMatchObject({
      type: "string",
      enum: ["true", "false"],
    });

    const unauthResponse = await app.request(`${BASE_URL}/v1/probe`);
    expect(unauthResponse.status).toBe(401);
    expect(unauthResponse.headers.get(REQUEST_ID_HEADER)).toBeTruthy();
    expect(unauthResponse.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    const unauthBody = await unauthResponse.json();
    expect(problemDetailsSchema.safeParse(unauthBody).success).toBe(true);
    expect(unauthBody.type).toBe("urn:housekeeping:problem:unauthenticated");

    const notFoundResponse = await app.request(`${BASE_URL}/missing`);
    expect(notFoundResponse.status).toBe(404);
    expect(notFoundResponse.headers.get(REQUEST_ID_HEADER)).toBeTruthy();
    expect(notFoundResponse.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    const notFoundBody = await notFoundResponse.json();
    expect(problemDetailsSchema.safeParse(notFoundBody).success).toBe(true);
    expect(notFoundBody.type).toBe("urn:housekeeping:problem:not-found");
  });
});
