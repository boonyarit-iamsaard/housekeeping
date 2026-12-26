import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiProblemError,
  createIdempotencyKey,
  parseApiProblem,
  unwrapApiResponse,
} from "./problem.ts";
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

  it("falls back to status-based problem when body is not RFC 9457", () => {
    const response = new Response("Bad Gateway", { status: 502, statusText: "Bad Gateway" });

    expect(parseApiProblem("<html>error</html>", response)).toEqual({
      status: 502,
      code: "internal-error",
      title: "Bad Gateway",
    });
  });

  it("maps 4xx non-problem bodies to bad-request", () => {
    const response = new Response(null, { status: 404, statusText: "Not Found" });

    expect(parseApiProblem(null, response)).toEqual({
      status: 404,
      code: "bad-request",
      title: "Not Found",
    });
  });
});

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

    try {
      unwrapApiResponse({
        error: {
          status: 401,
          code: "unauthenticated",
          title: "Authentication required",
          detail: "Session expired",
        },
        response,
      });
      expect.unreachable("Expected unwrapApiResponse to throw ApiProblemError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiProblemError);
      expect((error as ApiProblemError).problem).toEqual({
        status: 401,
        code: "unauthenticated",
        title: "Authentication required",
        detail: "Session expired",
      });
    }
  });

  it("throws ApiProblemError with fallback problem for non-JSON errors", () => {
    const response = new Response("Bad Gateway", { status: 502, statusText: "Bad Gateway" });

    try {
      unwrapApiResponse({ error: "<html>error</html>", response });
      expect.unreachable("Expected unwrapApiResponse to throw ApiProblemError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiProblemError);
      expect((error as ApiProblemError).problem).toEqual({
        status: 502,
        code: "internal-error",
        title: "Bad Gateway",
      });
    }
  });

  it("throws ApiProblemError with 500 fallback when response is missing", () => {
    try {
      unwrapApiResponse({ error: undefined });
      expect.unreachable("Expected unwrapApiResponse to throw ApiProblemError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiProblemError);
      expect((error as ApiProblemError).problem).toEqual({
        status: 500,
        code: "internal-error",
        title: "Request failed with status 500",
      });
    }
  });

  it("throws ApiProblemError when a 200 OK response has undefined data", () => {
    const response = new Response(null, { status: 200, statusText: "OK" });

    try {
      unwrapApiResponse<{ id: string }>({ data: undefined, response });
      expect.unreachable("Expected unwrapApiResponse to throw ApiProblemError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiProblemError);
      expect((error as ApiProblemError).problem).toEqual({
        status: 200,
        code: "bad-request",
        title: "OK",
      });
    }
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
