import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./config.ts";

const validEnv = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/housekeeping",
  BETTER_AUTH_SECRET: "a-secret-key-that-is-at-least-32-characters",
  BETTER_AUTH_URL: "http://localhost:5000/api",
  CLIENT_ORIGINS: "http://localhost:4000/app, https://app.example.com/path",
};

describe("parseServerEnv", () => {
  it("applies defaults and normalizes origin URLs", () => {
    const config = parseServerEnv(validEnv);

    expect(config).toEqual({
      port: 5000,
      host: "0.0.0.0",
      databaseUrl: validEnv.DATABASE_URL,
      authSecret: validEnv.BETTER_AUTH_SECRET,
      authBaseUrl: "http://localhost:5000",
      clientOrigins: ["http://localhost:4000", "https://app.example.com"],
      authRateLimitEnabled: undefined,
      signUpEnabled: true,
    });
  });

  it("parses explicit port, host, and boolean flags", () => {
    const config = parseServerEnv({
      ...validEnv,
      PORT: "8080",
      HOST: "127.0.0.1",
      AUTH_RATE_LIMIT_ENABLED: "false",
      AUTH_SIGN_UP_ENABLED: "false",
    });

    expect(config.port).toBe(8080);
    expect(config.host).toBe("127.0.0.1");
    expect(config.authRateLimitEnabled).toBe(false);
    expect(config.signUpEnabled).toBe(false);
  });

  it("rejects invalid port numbers", () => {
    expect(() => parseServerEnv({ ...validEnv, PORT: "99999" })).toThrow();
    expect(() => parseServerEnv({ ...validEnv, PORT: "abc" })).toThrow();
    expect(() => parseServerEnv({ ...validEnv, PORT: "0" })).toThrow();
  });

  it("rejects missing client origins and short secrets", () => {
    expect(() => parseServerEnv({ ...validEnv, CLIENT_ORIGINS: " , " })).toThrow();
    expect(() => parseServerEnv({ ...validEnv, BETTER_AUTH_SECRET: "too-short" })).toThrow();
  });
});
