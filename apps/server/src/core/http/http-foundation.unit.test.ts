import { HTTPException } from "hono/http-exception";
import { describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { createUnitTestApp } from "../../testing/create-unit-test-app.ts";
import { defineCodeTable, toFieldErrors } from "./field-rejections.ts";
import { PROBLEM_MEDIA_TYPE, problemDetailsSchema } from "./problem-details.ts";
import { REQUEST_ID_HEADER } from "./request-context.ts";
import {
  createCommandMiddleware,
  createQueryMiddleware,
  createResourceParamMiddleware,
} from "./request-validation.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe("request context and CORS", () => {
  it("sets a unique server-generated X-Request-Id on every response", async () => {
    const app = createUnitTestApp();

    const first = await app.request("/health", {
      headers: { [REQUEST_ID_HEADER]: "client-supplied-id" },
    });
    const second = await app.request("/missing");

    const firstId = first.headers.get(REQUEST_ID_HEADER);
    const secondId = second.headers.get(REQUEST_ID_HEADER);
    expect(firstId).toMatch(UUID_PATTERN);
    expect(secondId).toMatch(UUID_PATTERN);
    expect(firstId).not.toBe("client-supplied-id");
    expect(firstId).not.toBe(secondId);
  });

  it("allows configured client origins with credentials and exposes required headers", async () => {
    const app = createUnitTestApp({
      clientOrigins: ["http://localhost:4000", "https://app.example.com"],
    });

    const allowed = await app.request("/health", {
      method: "OPTIONS",
      headers: {
        Origin: "https://app.example.com",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Content-Type, Idempotency-Key",
      },
    });
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://app.example.com");
    expect(allowed.headers.get("access-control-allow-credentials")).toBe("true");

    const exposed = await app.request("/health", {
      headers: { Origin: "http://localhost:4000" },
    });
    expect(exposed.headers.get("access-control-allow-origin")).toBe("http://localhost:4000");
    expect(exposed.headers.get("access-control-expose-headers")).toContain(REQUEST_ID_HEADER);
    expect(exposed.headers.get("access-control-expose-headers")).toContain("Location");

    const disallowed = await app.request("/health", {
      headers: { Origin: "https://evil.example.com" },
    });
    expect(disallowed.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("Problem Details error responses", () => {
  it("returns 404 Problem Details for missing routes", async () => {
    const app = createUnitTestApp();

    const response = await app.request("/does-not-exist");
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect(response.headers.get(REQUEST_ID_HEADER)).toMatch(UUID_PATTERN);
    expect(body).toEqual({
      type: "urn:housekeeping:problem:not-found",
      title: "Resource not found",
      status: 404,
      code: "not-found",
    });
  });

  it("maps HTTPException to Problem Details of its status", async () => {
    const app = createUnitTestApp();
    app.get("/forbidden", () => {
      throw new HTTPException(403, { message: "secret internal note" });
    });

    const response = await app.request("/forbidden");
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect(body).toEqual({
      type: "urn:housekeeping:problem:forbidden",
      title: "Forbidden",
      status: 403,
      code: "forbidden",
    });
  });

  it("returns opaque 500 Problem Details on unexpected errors", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const app = createUnitTestApp();
      app.get("/boom", () => {
        throw new Error("database password leaked");
      });

      const response = await app.request("/boom");
      const rawText = await response.text();
      const body = JSON.parse(rawText);

      expect(response.status).toBe(500);
      expect(response.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
      expect(response.headers.get(REQUEST_ID_HEADER)).toMatch(UUID_PATTERN);
      expect(rawText).not.toContain("database password leaked");
      expect(body).toEqual({
        type: "urn:housekeeping:problem:internal-error",
        title: "Internal server error",
        status: 500,
        code: "internal-error",
      });
      expect(consoleError).toHaveBeenCalledOnce();
    } finally {
      consoleError.mockRestore();
    }
  });
});

describe("request validation", () => {
  it("returns 422 Problem Details with RFC 6901 JSON Pointer field errors", async () => {
    const app = createUnitTestApp();
    const schema = z.object({
      name: z.string().min(3),
      "a/b~c": z.string().min(1),
    });

    app.post("/items", createCommandMiddleware(schema), (c) => c.json(c.req.valid("json")));

    const response = await app.request("/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "a", "a/b~c": "" }),
    });
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(response.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
    expect(problemDetailsSchema.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({
      type: "urn:housekeeping:problem:invalid-command",
      status: 422,
      code: "invalid-command",
      errors: [
        { pointer: "#/name", code: "too-small" },
        { pointer: "#/a~1b~0c", code: "too-small" },
      ],
    });
  });

  it("returns 404 for malformed path parameters and 400 for malformed queries", async () => {
    const app = createUnitTestApp();
    app.get("/items/:id", createResourceParamMiddleware(z.object({ id: z.uuid() })), (c) =>
      c.json({ id: c.req.valid("param").id }),
    );
    app.get(
      "/items",
      createQueryMiddleware(z.object({ limit: z.coerce.number().int().positive() })),
      (c) => c.json({ limit: c.req.valid("query").limit }),
    );

    const badParam = await app.request("/items/not-a-uuid");
    expect(badParam.status).toBe(404);
    expect(badParam.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);

    const badQuery = await app.request("/items?limit=-5");
    expect(badQuery.status).toBe(400);
    expect(badQuery.headers.get("content-type")).toContain(PROBLEM_MEDIA_TYPE);
  });
});

describe("defineCodeTable and toFieldErrors", () => {
  it("projects domain field rejections onto JSON Pointer errors", () => {
    type Rejection =
      | { readonly field: "name"; readonly code: "duplicate-name" }
      | { readonly field: "amount"; readonly code: "exceeds-limit"; readonly max: number };

    const codes = defineCodeTable<Rejection>("Item", {
      "duplicate-name": "plain",
      "exceeds-limit": {
        facts: { max: z.number() },
        project(rejection) {
          return { max: rejection.max };
        },
      },
    });

    const errors = toFieldErrors(
      {
        rejections: [
          { field: "name", code: "duplicate-name" },
          { field: "amount", code: "exceeds-limit", max: 100 },
        ],
      },
      {
        pointers: { name: "#/name", amount: "#/amount" },
        codes,
      },
    );

    expect(errors).toEqual([
      { pointer: "#/name", code: "duplicate-name" },
      { pointer: "#/amount", code: "exceeds-limit", max: 100 },
    ]);
    expect(
      codes.validationFieldErrorSchema.safeParse({
        pointer: "#/name",
        code: "duplicate-name",
      }).success,
    ).toBe(false);
    expect(
      codes.validationFieldErrorSchema.safeParse({
        pointer: "#/name",
        code: "too-small",
      }).success,
    ).toBe(true);
  });
});
