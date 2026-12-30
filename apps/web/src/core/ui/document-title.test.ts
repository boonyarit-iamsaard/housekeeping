import { describe, expect, it } from "vitest";
import { formatPageTitle } from "./document-title.ts";

describe("formatPageTitle", () => {
  it("formats a page title with the Housekeeping suffix", () => {
    expect(formatPageTitle("Inbox")).toBe("Inbox · Housekeeping");
    expect(formatPageTitle("Future Log")).toBe("Future Log · Housekeeping");
    expect(formatPageTitle("Sign in")).toBe("Sign in · Housekeeping");
  });

  it("returns Housekeeping when no page title is given", () => {
    expect(formatPageTitle(undefined)).toBe("Housekeeping");
    expect(formatPageTitle("   ")).toBe("Housekeeping");
  });
});
