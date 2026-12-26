import { describe, expect, it } from "vitest";
import {
  createEntryDateDraft,
  setEntryDatePrecision,
  setEntryDateValue,
  setEntryTimeValue,
  toEntryDatePatch,
} from "./date-draft";

describe("createEntryDateDraft", () => {
  it("creates a none draft when date is null", () => {
    expect(createEntryDateDraft({ date: null, time: "09:30" })).toEqual({
      precision: "none",
    });
  });

  it("creates a month draft and drops any stray time", () => {
    expect(createEntryDateDraft({ date: "2026-08", time: "14:00" })).toEqual({
      precision: "month",
      date: "2026-08",
    });
  });

  it("creates a day draft with or without time", () => {
    expect(createEntryDateDraft({ date: "2026-04-20", time: "09:15" })).toEqual({
      precision: "day",
      date: "2026-04-20",
      time: "09:15",
    });
    expect(createEntryDateDraft({ date: "2026-04-20", time: null })).toEqual({
      precision: "day",
      date: "2026-04-20",
      time: "",
    });
  });
});

describe("setEntryDatePrecision", () => {
  const today = "2026-04-15";

  it("returns an equal copy when switching to the current precision", () => {
    const draft = { precision: "day" as const, date: "2026-04-20", time: "10:00" };
    expect(setEntryDatePrecision({ draft, precision: "day", today })).toEqual(draft);
  });

  it("clears date and time when switching from day to none", () => {
    const draft = { precision: "day" as const, date: "2026-04-20", time: "10:00" };
    expect(setEntryDatePrecision({ draft, precision: "none", today })).toEqual({
      precision: "none",
    });
  });

  it("preserves YYYY-MM and clears time when switching from day to month", () => {
    const draft = { precision: "day" as const, date: "2026-07-19", time: "15:45" };
    expect(setEntryDatePrecision({ draft, precision: "month", today })).toEqual({
      precision: "month",
      date: "2026-07",
    });
  });

  it("preserves a non-current month as its first day when switching from month to day", () => {
    expect(
      setEntryDatePrecision({
        draft: { precision: "month", date: "2026-08" },
        precision: "day",
        today,
      }),
    ).toEqual({
      precision: "day",
      date: "2026-08-01",
      time: "",
    });

    expect(
      setEntryDatePrecision({
        draft: { precision: "month", date: "2026-01" },
        precision: "day",
        today,
      }),
    ).toEqual({
      precision: "day",
      date: "2026-01-01",
      time: "",
    });
  });

  it("defaults to today when switching from current month or blank month to day", () => {
    expect(
      setEntryDatePrecision({
        draft: { precision: "month", date: "2026-04" },
        precision: "day",
        today,
      }),
    ).toEqual({
      precision: "day",
      date: "2026-04-15",
      time: "",
    });

    expect(
      setEntryDatePrecision({
        draft: { precision: "month", date: "" },
        precision: "day",
        today,
      }),
    ).toEqual({
      precision: "day",
      date: "2026-04-15",
      time: "",
    });
  });

  it("defaults to today or current month when switching from none", () => {
    const noneDraft = { precision: "none" as const };
    expect(setEntryDatePrecision({ draft: noneDraft, precision: "day", today })).toEqual({
      precision: "day",
      date: "2026-04-15",
      time: "",
    });
    expect(setEntryDatePrecision({ draft: noneDraft, precision: "month", today })).toEqual({
      precision: "month",
      date: "2026-04",
    });
  });
});

describe("setEntryDateValue and setEntryTimeValue", () => {
  it("clears time when clearing the date in day mode", () => {
    const draft = { precision: "day" as const, date: "2026-04-20", time: "14:30" };
    expect(setEntryDateValue(draft, "")).toEqual({
      precision: "day",
      date: "",
      time: "",
    });
    expect(setEntryDateValue(draft, "2026-04-25")).toEqual({
      precision: "day",
      date: "2026-04-25",
      time: "14:30",
    });
  });

  it("slices month values to YYYY-MM", () => {
    const draft = { precision: "month" as const, date: "2026-04" };
    expect(setEntryDateValue(draft, "2026-09-12")).toEqual({
      precision: "month",
      date: "2026-09",
    });
  });

  it("ignores date updates in none mode", () => {
    const draft = { precision: "none" as const };
    expect(setEntryDateValue(draft, "2026-04-20")).toEqual({ precision: "none" });
  });

  it("allows time updates only in day mode", () => {
    expect(setEntryTimeValue({ precision: "day", date: "2026-04-20", time: "" }, "08:45")).toEqual({
      precision: "day",
      date: "2026-04-20",
      time: "08:45",
    });
    expect(setEntryTimeValue({ precision: "month", date: "2026-04" }, "08:45")).toEqual({
      precision: "month",
      date: "2026-04",
    });
    expect(setEntryTimeValue({ precision: "none" }, "08:45")).toEqual({
      precision: "none",
    });
  });
});

describe("toEntryDatePatch", () => {
  it("serializes none and blank dates as null date and null time", () => {
    expect(toEntryDatePatch({ precision: "none" })).toEqual({
      date: null,
      time: null,
    });
    expect(toEntryDatePatch({ precision: "day", date: "", time: "10:00" })).toEqual({
      date: null,
      time: null,
    });
    expect(toEntryDatePatch({ precision: "month", date: "" })).toEqual({
      date: null,
      time: null,
    });
  });

  it("serializes month drafts with null time", () => {
    expect(toEntryDatePatch({ precision: "month", date: "2026-09" })).toEqual({
      date: "2026-09",
      time: null,
    });
  });

  it("serializes day drafts with optional time", () => {
    expect(toEntryDatePatch({ precision: "day", date: "2026-09-10", time: "" })).toEqual({
      date: "2026-09-10",
      time: null,
    });
    expect(toEntryDatePatch({ precision: "day", date: "2026-09-10", time: "18:30" })).toEqual({
      date: "2026-09-10",
      time: "18:30",
    });
  });
});
