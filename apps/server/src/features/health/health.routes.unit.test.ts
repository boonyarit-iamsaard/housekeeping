import { describe, expect, it } from "vitest";
import { createApp } from "../../app.ts";

describe("GET /health", () => {
  it("returns 200 with ok status", async () => {
    const app = createApp();
    const response = await app.request("/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
