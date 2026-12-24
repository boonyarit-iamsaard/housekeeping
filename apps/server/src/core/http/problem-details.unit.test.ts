import { describe, expect, it } from "vitest";
import {
  createProblemDetails,
  getProblemOptionsForStatus,
  problemDetailsSchema,
} from "./problem-details.ts";

describe("createProblemDetails", () => {
  it("uses the urn:housekeeping:problem: prefix and copies errors", () => {
    const errors = [{ pointer: "#/name", code: "too-small" }];
    const problem = createProblemDetails({
      ...getProblemOptionsForStatus(422),
      detail: "Validation failed",
      instance: "/v1/items",
      errors,
      extensions: { extra: 42 },
    });

    expect(problem).toEqual({
      type: "urn:housekeeping:problem:invalid-command",
      title: "Command is invalid",
      status: 422,
      code: "invalid-command",
      detail: "Validation failed",
      instance: "/v1/items",
      errors: [{ pointer: "#/name", code: "too-small" }],
      extra: 42,
    });
    expect(problem.errors).not.toBe(errors);
    expect(problemDetailsSchema.safeParse(problem).success).toBe(true);
  });

  it("maps standard HTTP statuses to stable codes", () => {
    expect(getProblemOptionsForStatus(401)).toEqual({
      code: "unauthenticated",
      status: 401,
      title: "Authentication required",
    });
    expect(getProblemOptionsForStatus(404)).toEqual({
      code: "not-found",
      status: 404,
      title: "Resource not found",
    });
    expect(getProblemOptionsForStatus(500)).toEqual({
      code: "internal-error",
      status: 500,
      title: "Internal server error",
    });
  });

  it("falls back to bad-request or internal-error for unmapped statuses", () => {
    expect(getProblemOptionsForStatus(418).code).toBe("bad-request");
    expect(getProblemOptionsForStatus(502).code).toBe("internal-error");
  });
});
