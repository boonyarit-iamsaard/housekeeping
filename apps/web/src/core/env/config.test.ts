import { describe, expect, it } from "vitest";
import { parseClientConfig } from "./config.ts";

describe("parseClientConfig", () => {
  it("normalizes VITE_API_ORIGIN to origin", () => {
    expect(parseClientConfig({ VITE_API_ORIGIN: "http://localhost:5000/" })).toEqual({
      apiOrigin: "http://localhost:5000",
    });
  });

  it("rejects missing or non-http origins", () => {
    expect(() => parseClientConfig({})).toThrow();
    expect(() => parseClientConfig({ VITE_API_ORIGIN: "ftp://example.com" })).toThrow();
  });
});
