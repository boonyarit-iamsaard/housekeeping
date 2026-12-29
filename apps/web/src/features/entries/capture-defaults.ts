import type { QuickCaptureStatus } from "./quick-capture";
import type { ViewFilterSearch } from "./view-search";

export interface CaptureDefaults {
  defaultDate: string | null;
  defaultStatus: QuickCaptureStatus;
  filter: ViewFilterSearch;
  heading: string;
}

const FILTERED_ROUTES = new Set([
  "/today",
  "/inbox",
  "/waiting",
  "/someday",
  "/stale",
  "/all",
  "/calendar",
  "/future-log",
]);

export interface ResolveCaptureDefaultsInput {
  pathname: string;
  search: Readonly<ViewFilterSearch>;
  today: string;
}

export function resolveCaptureDefaults({
  pathname,
  search,
  today,
}: Readonly<ResolveCaptureDefaultsInput>): CaptureDefaults {
  const filter: ViewFilterSearch = FILTERED_ROUTES.has(pathname)
    ? {
        ...(search.areaId ? { areaId: search.areaId } : {}),
        ...(search.tagId ? { tagId: search.tagId } : {}),
      }
    : {};

  switch (pathname) {
    case "/today":
      return { defaultDate: today, defaultStatus: "open", filter, heading: "Add to Today" };
    case "/waiting":
      return { defaultDate: null, defaultStatus: "waiting", filter, heading: "Add to Waiting" };
    case "/someday":
      return { defaultDate: null, defaultStatus: "someday", filter, heading: "Add to Someday" };
    default:
      return { defaultDate: null, defaultStatus: "open", filter, heading: "Add to Inbox" };
  }
}
