import { describe, expect, it } from "vitest";
import { getAuthErrorMessage } from "./error-message.ts";

describe("getAuthErrorMessage", () => {
  const signInFallback = "Could not sign you in. Please try again.";
  const signUpFallback = "Could not create your account. Please try again.";

  it("keeps a clear message for wrong sign-in details", () => {
    expect(
      getAuthErrorMessage(
        { status: 401, code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" },
        signInFallback,
      ),
    ).toBe("Invalid email or password.");

    expect(getAuthErrorMessage({ status: 401, statusText: "Unauthorized" }, signInFallback)).toBe(
      "Invalid email or password.",
    );
  });

  it("keeps clear messages for user-correctable sign-up errors", () => {
    expect(
      getAuthErrorMessage(
        { status: 422, code: "USER_ALREADY_EXISTS", message: "User already exists" },
        signUpFallback,
      ),
    ).toBe("An account with that email already exists.");

    expect(
      getAuthErrorMessage(
        {
          status: 422,
          code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
          message: "User already exists. Use another email.",
        },
        signUpFallback,
      ),
    ).toBe("An account with that email already exists.");

    expect(getAuthErrorMessage({ status: 400, code: "PASSWORD_TOO_SHORT" }, signUpFallback)).toBe(
      "Password is too short.",
    );

    expect(getAuthErrorMessage({ status: 400, code: "PASSWORD_TOO_LONG" }, signUpFallback)).toBe(
      "Password is too long.",
    );

    expect(getAuthErrorMessage({ status: 400, code: "INVALID_EMAIL" }, signUpFallback)).toBe(
      "Please enter a valid email address.",
    );
  });

  it("returns a plain wait message for 429 responses", () => {
    expect(
      getAuthErrorMessage({ status: 429, statusText: "Too Many Requests" }, signInFallback),
    ).toBe("Too many requests. Please wait a moment and try again.");
  });

  it("uses the fallback for 5xx errors and never surfaces server or status text", () => {
    expect(
      getAuthErrorMessage(
        {
          status: 500,
          statusText: "Internal Server Error",
          message: "Request failed with status 500",
        },
        signInFallback,
      ),
    ).toBe(signInFallback);

    expect(
      getAuthErrorMessage({ status: 503, statusText: "Service Unavailable" }, signUpFallback),
    ).toBe(signUpFallback);
  });

  it("uses the fallback for unknown errors", () => {
    expect(
      getAuthErrorMessage(
        { status: 400, statusText: "Bad Request", message: "Boom" },
        signInFallback,
      ),
    ).toBe(signInFallback);

    expect(getAuthErrorMessage({}, signUpFallback)).toBe(signUpFallback);
  });
});
