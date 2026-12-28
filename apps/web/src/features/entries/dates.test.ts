import { afterEach, describe, expect, it } from "vitest";
import { getLocalDayBounds } from "./dates";

const systemZone = process.env.TZ;

describe("getLocalDayBounds", () => {
  afterEach(() => {
    if (systemZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = systemZone;
    }
  });

  it.each([
    { zone: "Asia/Bangkok", day: "2026-04-29", start: "2026-04-28T17:00", end: "2026-04-29T17:00" },
    { zone: "Asia/Bangkok", day: "2026-12-31", start: "2026-12-30T17:00", end: "2026-12-31T17:00" },
    // Clocks go forward: 23 hours.
    {
      zone: "America/New_York",
      day: "2026-03-08",
      start: "2026-03-08T05:00",
      end: "2026-03-09T04:00",
    },
    // Clocks go back: 25 hours.
    {
      zone: "America/New_York",
      day: "2026-11-01",
      start: "2026-11-01T04:00",
      end: "2026-11-02T05:00",
    },
    // Clocks go forward at midnight, so the day starts at 01:00.
    {
      zone: "America/Santiago",
      day: "2026-09-06",
      start: "2026-09-06T04:00",
      end: "2026-09-07T03:00",
    },
  ])("in $zone, $day runs from $start to $end UTC", ({ zone, day, start, end }) => {
    process.env.TZ = zone;
    expect(getLocalDayBounds(day)).toEqual({ start: `${start}:00.000Z`, end: `${end}:00.000Z` });
  });
});
