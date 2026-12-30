import { describe, expect, it } from "vitest";
import { formatHeadingCount, formatHeadingCountLabel } from "./page-heading-count.ts";

describe("formatHeadingCount", () => {
  it("shows exact count when all entries are loaded", () => {
    expect(formatHeadingCount({ count: 0, hasMore: false })).toBe("0");
    expect(formatHeadingCount({ count: 1, hasMore: false })).toBe("1");
    expect(formatHeadingCount({ count: 12, hasMore: false })).toBe("12");
  });

  it("adds a plus sign while more entries can be loaded", () => {
    expect(formatHeadingCount({ count: 50, hasMore: true })).toBe("50+");
  });
});

describe("formatHeadingCountLabel", () => {
  it("uses singular and plural nouns for exact counts", () => {
    expect(formatHeadingCountLabel({ count: 0, hasMore: false })).toBe("0 entries");
    expect(formatHeadingCountLabel({ count: 1, hasMore: false })).toBe("1 entry");
    expect(formatHeadingCountLabel({ count: 2, hasMore: false })).toBe("2 entries");
  });

  it("announces when more entries can be loaded", () => {
    expect(formatHeadingCountLabel({ count: 50, hasMore: true })).toBe("More than 50 entries");
  });
});
