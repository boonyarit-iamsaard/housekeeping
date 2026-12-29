import { describe, expect, it } from "vitest";
import { getRowStatusActions, pickAdjacentEntryId } from "./entry-row-actions-model";

describe("getRowStatusActions", () => {
  it("returns Waiting, Someday, and Drop actions for an open entry", () => {
    const actions = getRowStatusActions({ title: "Buy milk", status: "open" });
    expect(actions).toEqual([
      {
        status: "waiting",
        active: false,
        nextStatus: "waiting",
        label: "Waiting",
        ariaLabel: "Move Buy milk to Waiting",
      },
      {
        status: "someday",
        active: false,
        nextStatus: "someday",
        label: "Someday",
        ariaLabel: "Move Buy milk to Someday",
      },
      {
        status: "dropped",
        active: false,
        nextStatus: "dropped",
        label: "Drop",
        ariaLabel: "Drop Buy milk",
      },
    ]);
  });

  it("marks Waiting as active and offers to reopen it", () => {
    const [waiting, someday, dropped] = getRowStatusActions({
      title: "Claim refund",
      status: "waiting",
    });
    expect(waiting).toEqual({
      status: "waiting",
      active: true,
      nextStatus: "open",
      label: "Reopen from Waiting",
      ariaLabel: "Reopen Claim refund from Waiting",
    });
    expect(someday?.active).toBe(false);
    expect(dropped?.active).toBe(false);
  });

  it("marks Someday as active and offers to reopen it", () => {
    const [, someday] = getRowStatusActions({ title: "Learn pottery", status: "someday" });
    expect(someday).toEqual({
      status: "someday",
      active: true,
      nextStatus: "open",
      label: "Reopen from Someday",
      ariaLabel: "Reopen Learn pottery from Someday",
    });
  });

  it("marks Dropped as active and offers to reopen it", () => {
    const [, , dropped] = getRowStatusActions({ title: "Old errand", status: "dropped" });
    expect(dropped).toEqual({
      status: "dropped",
      active: true,
      nextStatus: "open",
      label: "Reopen",
      ariaLabel: "Reopen Old errand",
    });
  });
});

describe("pickAdjacentEntryId", () => {
  it("picks the next entry when one follows", () => {
    expect(pickAdjacentEntryId(["a", "b", "c"], "b")).toBe("c");
    expect(pickAdjacentEntryId(["a", "b", "c"], "a")).toBe("b");
  });

  it("picks the previous entry when the current entry is last", () => {
    expect(pickAdjacentEntryId(["a", "b", "c"], "c")).toBe("b");
  });

  it("returns null when the entry is alone or not present", () => {
    expect(pickAdjacentEntryId(["a"], "a")).toBeNull();
    expect(pickAdjacentEntryId(["a", "b"], "missing")).toBeNull();
    expect(pickAdjacentEntryId([], "a")).toBeNull();
  });
});
