import { describe, expect, it } from "vitest";
import { pickNextReviewEntryId } from "./review-queue";

describe("pickNextReviewEntryId", () => {
  it("opens the next entry in the previous visible order when an entry leaves the list", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c"],
        currentId: "a",
        nextIds: ["b", "c"],
      }),
    ).toBe("b");

    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c"],
        currentId: "b",
        nextIds: ["a", "c"],
      }),
    ).toBe("c");
  });

  it("returns undefined after the last loaded entry leaves the list", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c"],
        currentId: "c",
        nextIds: ["a", "b"],
      }),
    ).toBeUndefined();

    expect(
      pickNextReviewEntryId({
        previousIds: ["a"],
        currentId: "a",
        nextIds: [],
      }),
    ).toBeUndefined();
  });

  it("returns undefined when the entry stays in the list after saving", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c"],
        currentId: "b",
        nextIds: ["a", "b", "c"],
      }),
    ).toBeUndefined();
  });

  it("returns undefined when the entry stays in the list even if its position changed", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c"],
        currentId: "b",
        nextIds: ["b", "a", "c"],
      }),
    ).toBeUndefined();
  });

  it("opens the next entry after a delete without waiting for a refetched list", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c"],
        currentId: "b",
        nextIds: null,
      }),
    ).toBe("c");
  });

  it("returns undefined when deleting the last loaded entry", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b"],
        currentId: "b",
        nextIds: null,
      }),
    ).toBeUndefined();
  });

  it("skips entries that also disappeared concurrently from the refetched list", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c", "d"],
        currentId: "b",
        nextIds: ["a", "d"],
      }),
    ).toBe("d");

    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b", "c"],
        currentId: "b",
        nextIds: ["a"],
      }),
    ).toBeUndefined();
  });

  it("returns undefined when the current entry was not in the visible list", () => {
    expect(
      pickNextReviewEntryId({
        previousIds: ["a", "b"],
        currentId: "missing",
        nextIds: ["a", "b"],
      }),
    ).toBeUndefined();

    expect(
      pickNextReviewEntryId({
        previousIds: [],
        currentId: "a",
        nextIds: [],
      }),
    ).toBeUndefined();
  });
});
