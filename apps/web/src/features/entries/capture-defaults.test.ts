import { describe, expect, it } from "vitest";
import { resolveCaptureDefaults } from "./capture-defaults";

const TODAY = "2026-12-29";
const AREA_ID = "11111111-1111-4111-8111-111111111111";
const TAG_ID = "22222222-2222-4222-8222-222222222222";

describe("resolveCaptureDefaults", () => {
  it("captures to Today with today's date and active filters on /today", () => {
    expect(
      resolveCaptureDefaults({
        pathname: "/today",
        search: { areaId: AREA_ID, tagId: TAG_ID },
        today: TODAY,
      }),
    ).toEqual({
      defaultDate: TODAY,
      defaultStatus: "open",
      filter: { areaId: AREA_ID, tagId: TAG_ID },
      heading: "Add to Today",
    });
  });

  it("captures to Waiting with waiting status and active filters on /waiting", () => {
    expect(
      resolveCaptureDefaults({
        pathname: "/waiting",
        search: { areaId: AREA_ID },
        today: TODAY,
      }),
    ).toEqual({
      defaultDate: null,
      defaultStatus: "waiting",
      filter: { areaId: AREA_ID },
      heading: "Add to Waiting",
    });
  });

  it("captures to Someday with someday status and active filters on /someday", () => {
    expect(
      resolveCaptureDefaults({
        pathname: "/someday",
        search: { tagId: TAG_ID },
        today: TODAY,
      }),
    ).toEqual({
      defaultDate: null,
      defaultStatus: "someday",
      filter: { tagId: TAG_ID },
      heading: "Add to Someday",
    });
  });

  it("captures to Inbox with active filters on /inbox", () => {
    expect(
      resolveCaptureDefaults({
        pathname: "/inbox",
        search: { areaId: AREA_ID, tagId: TAG_ID },
        today: TODAY,
      }),
    ).toEqual({
      defaultDate: null,
      defaultStatus: "open",
      filter: { areaId: AREA_ID, tagId: TAG_ID },
      heading: "Add to Inbox",
    });
  });

  it.each(["/stale", "/all", "/calendar", "/future-log"])(
    "captures to Inbox while keeping Area and Tag filters on %s",
    (pathname) => {
      expect(
        resolveCaptureDefaults({
          pathname,
          search: { areaId: AREA_ID, tagId: TAG_ID },
          today: TODAY,
        }),
      ).toEqual({
        defaultDate: null,
        defaultStatus: "open",
        filter: { areaId: AREA_ID, tagId: TAG_ID },
        heading: "Add to Inbox",
      });
    },
  );

  it("captures to Inbox with no filters on /areas", () => {
    expect(
      resolveCaptureDefaults({
        pathname: "/areas",
        search: { areaId: AREA_ID, tagId: TAG_ID },
        today: TODAY,
      }),
    ).toEqual({
      defaultDate: null,
      defaultStatus: "open",
      filter: {},
      heading: "Add to Inbox",
    });
  });

  it("omits undefined filters", () => {
    expect(
      resolveCaptureDefaults({
        pathname: "/today",
        search: { areaId: undefined, tagId: undefined },
        today: TODAY,
      }),
    ).toEqual({
      defaultDate: TODAY,
      defaultStatus: "open",
      filter: {},
      heading: "Add to Today",
    });
  });
});
