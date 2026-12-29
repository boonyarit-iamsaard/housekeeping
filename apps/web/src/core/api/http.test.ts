import { afterEach, describe, expect, it, vi } from "vitest";
import type { ApiProblem } from "./http.ts";
import {
  ApiProblemError,
  createIdempotencyKey,
  getApiErrorMessage,
  parseApiProblem,
  unwrapApiResponse,
} from "./http.ts";
import { createUnauthenticatedInterceptor } from "./unauthenticated-interceptor.ts";

describe("parseApiProblem", () => {
  it("parses an RFC 9457 problem details payload", () => {
    const response = new Response(null, { status: 422, statusText: "Unprocessable Entity" });
    const body = {
      type: "urn:housekeeping:problem:invalid-command",
      status: 422,
      code: "invalid-command",
      title: "Invalid command",
      detail: "Validation failed",
      errors: [{ pointer: "#/email", code: "invalid-format", detail: "Must be an email" }],
    };

    const problem = parseApiProblem(body, response);

    expect(problem).toEqual({
      type: "urn:housekeeping:problem:invalid-command",
      status: 422,
      code: "invalid-command",
      title: "Invalid command",
      detail: "Validation failed",
      errors: [{ pointer: "#/email", code: "invalid-format", detail: "Must be an email" }],
    });
  });

  it("falls back to a plain internal-error problem when body is not RFC 9457", () => {
    const response = new Response("Bad Gateway", { status: 502, statusText: "Bad Gateway" });

    expect(parseApiProblem("<html>error</html>", response)).toEqual({
      status: 502,
      code: "internal-error",
      title: "Something went wrong.",
    });
  });

  it("maps 4xx non-problem bodies to a plain bad-request problem", () => {
    const response = new Response(null, { status: 404, statusText: "Not Found" });

    expect(parseApiProblem(null, response)).toEqual({
      status: 404,
      code: "bad-request",
      title: "Could not complete request.",
    });
  });
});

function expectApiProblem(fn: () => unknown, expected: ApiProblem): void {
  try {
    fn();
    expect.unreachable("Expected unwrapApiResponse to throw ApiProblemError");
  } catch (error) {
    if (!(error instanceof ApiProblemError)) {
      expect.unreachable("Expected unwrapApiResponse to throw ApiProblemError");
    }
    expect(error.problem).toEqual(expected);
  }
}

describe("unwrapApiResponse", () => {
  it("returns data for a 200 JSON response", () => {
    const response = new Response(null, { status: 200 });
    const data = unwrapApiResponse({ data: { signUp: "open" }, response });

    expect(data).toEqual({ signUp: "open" });
  });

  it("returns data for a 201 JSON response", () => {
    const response = new Response(null, { status: 201 });
    const data = unwrapApiResponse({ data: { id: "entry-1" }, response });

    expect(data).toEqual({ id: "entry-1" });
  });

  it("returns undefined for a 204 empty response without throwing", () => {
    const response = new Response(null, { status: 204 });
    const result = unwrapApiResponse<void>({ data: undefined, response });

    expect(result).toBeUndefined();
  });

  it("throws ApiProblemError with parsed RFC 9457 details for failed responses", () => {
    const response = new Response(null, { status: 401, statusText: "Unauthorized" });

    expectApiProblem(
      () =>
        unwrapApiResponse({
          error: {
            status: 401,
            code: "unauthenticated",
            title: "Authentication required",
            detail: "Session expired",
          },
          response,
        }),
      {
        status: 401,
        code: "unauthenticated",
        title: "Authentication required",
        detail: "Session expired",
      },
    );
  });

  it("throws ApiProblemError with fallback problem for non-JSON errors", () => {
    const response = new Response("Bad Gateway", { status: 502, statusText: "Bad Gateway" });

    expectApiProblem(() => unwrapApiResponse({ error: "<html>error</html>", response }), {
      status: 502,
      code: "internal-error",
      title: "Something went wrong.",
    });
  });

  it("throws ApiProblemError with 500 fallback when response is missing", () => {
    expectApiProblem(() => unwrapApiResponse({ error: undefined }), {
      status: 500,
      code: "internal-error",
      title: "Something went wrong.",
    });
  });

  it("throws ApiProblemError when a 200 OK response has undefined data", () => {
    const response = new Response(null, { status: 200, statusText: "OK" });

    expectApiProblem(() => unwrapApiResponse<{ id: string }>({ data: undefined, response }), {
      status: 200,
      code: "bad-request",
      title: "Could not complete request.",
    });
  });
});

describe("createIdempotencyKey", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns non-empty unique keys on repeated calls", () => {
    const first = createIdempotencyKey();
    const second = createIdempotencyKey();

    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBeGreaterThan(0);
    expect(first).not.toBe(second);
  });

  it("falls back cleanly when crypto.randomUUID is unavailable", () => {
    vi.stubGlobal("crypto", undefined);

    const first = createIdempotencyKey();
    const second = createIdempotencyKey();

    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBeGreaterThan(0);
    expect(first).not.toBe(second);
  });
});

describe("ApiProblemError", () => {
  it("uses detail over title for the message", () => {
    const problem = {
      status: 401,
      code: "unauthenticated",
      title: "Authentication required",
      detail: "Session expired",
    };

    const error = new ApiProblemError(problem);

    expect(error.name).toBe("ApiProblemError");
    expect(error.message).toBe("Session expired");
    expect(error.problem).toBe(problem);
  });
});

describe("getApiErrorMessage", () => {
  const fallback = "Could not save this entry. Please try again.";

  it("uses the fallback for 5xx ApiProblemError even when server text is present", () => {
    const error = new ApiProblemError({
      status: 500,
      code: "internal-error",
      title: "Server temporarily unavailable",
      detail: "Request failed with status 500",
    });

    expect(getApiErrorMessage(error, fallback)).toBe(fallback);
  });

  it("keeps helpful detail for conflict errors such as duplicate Area names", () => {
    const error = new ApiProblemError({
      status: 409,
      code: "conflict",
      title: "Resource conflict",
      detail: "An Area with that name already exists.",
    });

    expect(getApiErrorMessage(error, fallback)).toBe("An Area with that name already exists.");
  });

  it("keeps helpful detail for invalid-command validation errors", () => {
    const error = new ApiProblemError({
      status: 422,
      code: "invalid-command",
      title: "Command is invalid",
      detail: "Area name must be 100 characters or fewer.",
    });

    expect(getApiErrorMessage(error, fallback)).toBe("Area name must be 100 characters or fewer.");
  });

  it("falls back when a conflict or validation error has no detail", () => {
    const error = new ApiProblemError({
      status: 422,
      code: "invalid-command",
      title: "Command is invalid",
    });

    expect(getApiErrorMessage(error, fallback)).toBe(fallback);
  });

  it("returns a plain wait message for 429 rate-limited errors", () => {
    const error = new ApiProblemError({
      status: 429,
      code: "rate-limited",
      title: "Too many requests",
    });

    expect(getApiErrorMessage(error, fallback)).toBe(
      "Too many requests. Please wait a moment and try again.",
    );
  });

  it("uses the fallback for non-input 4xx errors such as 400 or 404", () => {
    const error = new ApiProblemError({
      status: 404,
      code: "not-found",
      title: "Resource not found",
      detail: "Entry 123 not found",
    });

    expect(getApiErrorMessage(error, fallback)).toBe(fallback);
  });

  it("uses the fallback for generic Error and non-Error values", () => {
    expect(getApiErrorMessage(new TypeError("Failed to fetch"), fallback)).toBe(fallback);
    expect(getApiErrorMessage(new Error("Request failed with status 500"), fallback)).toBe(
      fallback,
    );
    expect(getApiErrorMessage("boom", fallback)).toBe(fallback);
  });
});

describe("createUnauthenticatedInterceptor", () => {
  it("calls handler on 401 and returns the original response", () => {
    const onUnauthenticated = vi.fn();
    const interceptor = createUnauthenticatedInterceptor(onUnauthenticated);
    const response = new Response(null, { status: 401 });

    const returned = interceptor(response);

    expect(onUnauthenticated).toHaveBeenCalledTimes(1);
    expect(returned).toBe(response);
  });

  it("does not call handler for non-401 responses", () => {
    const onUnauthenticated = vi.fn();
    const interceptor = createUnauthenticatedInterceptor(onUnauthenticated);
    const response = new Response(null, { status: 200 });

    const returned = interceptor(response);

    expect(onUnauthenticated).not.toHaveBeenCalled();
    expect(returned).toBe(response);
  });
});
