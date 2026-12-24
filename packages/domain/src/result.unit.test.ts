import { describe, expect, it } from "vitest";
import { err, ok } from "./result.ts";

describe("result", () => {
  it("wraps a success value", () => {
    expect(ok(42)).toEqual({ ok: true, value: 42 });
  });

  it("wraps an error value", () => {
    expect(err("not-found")).toEqual({ ok: false, error: "not-found" });
  });
});
