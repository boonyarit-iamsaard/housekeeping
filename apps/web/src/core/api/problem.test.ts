import { describe, expect, it, vi } from "vitest";
import { ApiProblemError, parseApiProblem, readApiResponse } from "./problem.ts";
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

describe("readApiResponse", () => {
  it("returns ok for successful response with data", () => {
    const response = new Response(null, { status: 200 });
    const result = readApiResponse({ data: { signUp: "open" }, response });

    expect(result).toEqual({ ok: true, value: { signUp: "open" } });
  });

  it("returns err with parsed problem for failed response", () => {
    const response = new Response(null, { status: 401, statusText: "Unauthorized" });
    const result = readApiResponse({
      error: {
        status: 401,
        code: "unauthenticated",
        title: "Authentication required",
      },
      response,
    });

    expect(result).toEqual({
      ok: false,
      error: {
        status: 401,
        code: "unauthenticated",
        title: "Authentication required",
      },
    });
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
