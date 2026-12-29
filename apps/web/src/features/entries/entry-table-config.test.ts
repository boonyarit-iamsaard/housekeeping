import { describe, expect, it } from "vitest";
import {
  formatSortOptionValue,
  getRowActionsRightClass,
  getSortOptions,
  getTableColumns,
  parseSortOptionValue,
} from "./entry-table-config";

describe("getTableColumns", () => {
  it("shows only meaningful columns after Title on each view", () => {
    expect(getTableColumns("inbox").map((column) => column.id)).toEqual([
      "title",
      "area",
      "deadline",
    ]);
    expect(getTableColumns("waiting").map((column) => column.id)).toEqual([
      "title",
      "area",
      "date",
      "deadline",
    ]);
    expect(getTableColumns("someday").map((column) => column.id)).toEqual([
      "title",
      "area",
      "date",
      "deadline",
    ]);
    expect(getTableColumns("stale").map((column) => column.id)).toEqual([
      "title",
      "area",
      "date",
      "deadline",
    ]);
    expect(getTableColumns("all").map((column) => column.id)).toEqual([
      "title",
      "status",
      "area",
      "date",
      "deadline",
    ]);
  });
});

describe("getRowActionsRightClass", () => {
  it("offsets actions past Deadline on Inbox and past Date and Deadline elsewhere", () => {
    expect(getRowActionsRightClass("inbox")).toContain("right-20");
    expect(getRowActionsRightClass("waiting")).toContain("right-41");
    expect(getRowActionsRightClass("someday")).toContain("right-41");
    expect(getRowActionsRightClass("stale")).toContain("right-41");
    expect(getRowActionsRightClass("all")).toContain("right-41");
  });
});

describe("sort option helpers", () => {
  it("lists Default order followed by ascending and descending options for the view's columns", () => {
    expect(getSortOptions("inbox")).toEqual([
      { value: "", label: "Default order" },
      { value: "title:asc", label: "Title (A–Z)" },
      { value: "title:desc", label: "Title (Z–A)" },
      { value: "area:asc", label: "Area (A–Z)" },
      { value: "area:desc", label: "Area (Z–A)" },
      { value: "deadline:asc", label: "Deadline (soonest)" },
      { value: "deadline:desc", label: "Deadline (latest)" },
    ]);

    expect(getSortOptions("waiting").map((option) => option.value)).toEqual([
      "",
      "title:asc",
      "title:desc",
      "area:asc",
      "area:desc",
      "date:asc",
      "date:desc",
      "deadline:asc",
      "deadline:desc",
    ]);
  });

  it("parses and formats sort option values", () => {
    expect(parseSortOptionValue("")).toBeUndefined();
    expect(parseSortOptionValue("bogus")).toBeUndefined();
    expect(parseSortOptionValue("deadline:desc")).toEqual({
      column: "deadline",
      direction: "desc",
    });
    expect(formatSortOptionValue(undefined)).toBe("");
    expect(formatSortOptionValue({ column: "date", direction: "asc" })).toBe("date:asc");
  });
});
