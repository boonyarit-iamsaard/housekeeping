import { describe, expect, it } from "vitest";
import { formatCalendarDayLabel, getHorizontalScrollEdges } from "./calendar-helpers";

describe("formatCalendarDayLabel", () => {
  it("uses singular entry when there is one entry and no active deadlines", () => {
    expect(
      formatCalendarDayLabel({
        dateHeading: "Wednesday, 15 April",
        entryCount: 1,
        activeDeadlineCount: 0,
      }),
    ).toBe("Wednesday, 15 April, 1 entry");
  });

  it("uses plural entries for zero or multiple entries", () => {
    expect(
      formatCalendarDayLabel({
        dateHeading: "Wednesday, 15 April",
        entryCount: 0,
        activeDeadlineCount: 0,
      }),
    ).toBe("Wednesday, 15 April, 0 entries");
    expect(
      formatCalendarDayLabel({
        dateHeading: "Wednesday, 15 April",
        entryCount: 3,
        activeDeadlineCount: 0,
      }),
    ).toBe("Wednesday, 15 April, 3 entries");
  });

  it("counts one active deadline with singular wording", () => {
    expect(
      formatCalendarDayLabel({
        dateHeading: "Wednesday, 15 April",
        entryCount: 1,
        activeDeadlineCount: 1,
      }),
    ).toBe("Wednesday, 15 April, 1 entry, 1 deadline");
  });

  it("counts multiple active deadlines with plural wording", () => {
    expect(
      formatCalendarDayLabel({
        dateHeading: "Wednesday, 15 April",
        entryCount: 4,
        activeDeadlineCount: 2,
      }),
    ).toBe("Wednesday, 15 April, 4 entries, 2 deadlines");
  });
});

describe("getHorizontalScrollEdges", () => {
  it("reports no edges when content fits horizontally", () => {
    expect(getHorizontalScrollEdges({ scrollLeft: 0, scrollWidth: 600, clientWidth: 600 })).toEqual(
      { left: false, right: false },
    );
    expect(getHorizontalScrollEdges({ scrollLeft: 0, scrollWidth: 500, clientWidth: 600 })).toEqual(
      { left: false, right: false },
    );
  });

  it("reports only the right edge at the start of overflowed content", () => {
    expect(getHorizontalScrollEdges({ scrollLeft: 0, scrollWidth: 616, clientWidth: 512 })).toEqual(
      { left: false, right: true },
    );
  });

  it("reports both edges while scrolled into the middle", () => {
    expect(
      getHorizontalScrollEdges({ scrollLeft: 40, scrollWidth: 616, clientWidth: 512 }),
    ).toEqual({ left: true, right: true });
  });

  it("reports only the left edge at the end, allowing 1px sub-pixel rounding", () => {
    expect(
      getHorizontalScrollEdges({ scrollLeft: 103.5, scrollWidth: 616, clientWidth: 512 }),
    ).toEqual({ left: true, right: false });
  });
});
