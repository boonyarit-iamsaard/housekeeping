import { describe, expect, it } from "vitest";
import { shouldCollapseFilters, TOOLBAR_GAP_PX } from "./toolbar-fit";

describe("shouldCollapseFilters", () => {
  it("always collapses on phones even when everything would fit", () => {
    expect(
      shouldCollapseFilters({
        isDesktop: false,
        containerWidth: 1200,
        leftWidth: 100,
        filtersWidth: 320,
      }),
    ).toBe(true);
  });

  it("keeps filters inline on desktop when they fit with the gap", () => {
    expect(
      shouldCollapseFilters({
        isDesktop: true,
        containerWidth: 100 + TOOLBAR_GAP_PX + 320,
        leftWidth: 100,
        filtersWidth: 320,
      }),
    ).toBe(false);
  });

  it("collapses filters on desktop when left control, gap, and filters overflow", () => {
    expect(
      shouldCollapseFilters({
        isDesktop: true,
        containerWidth: 100 + TOOLBAR_GAP_PX + 320 - 1,
        leftWidth: 100,
        filtersWidth: 320,
      }),
    ).toBe(true);
  });

  it("stays inline while widths have not been measured yet on desktop", () => {
    expect(
      shouldCollapseFilters({
        isDesktop: true,
        containerWidth: 0,
        leftWidth: 100,
        filtersWidth: 320,
      }),
    ).toBe(false);
    expect(
      shouldCollapseFilters({
        isDesktop: true,
        containerWidth: 800,
        leftWidth: 100,
        filtersWidth: 0,
      }),
    ).toBe(false);
  });
});
