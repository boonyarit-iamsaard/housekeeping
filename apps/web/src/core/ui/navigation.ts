import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  CalendarRange,
  FolderKanban,
  Hourglass,
  Inbox,
  List,
  Sparkles,
} from "lucide-react";

export type NavRoutePath =
  | "/today"
  | "/inbox"
  | "/calendar"
  | "/future-log"
  | "/waiting"
  | "/someday"
  | "/stale"
  | "/all"
  | "/areas";

export type NavBadgeKey = "inbox" | "stale";

export type NavSectionId = "primary" | "review" | "archive";

export interface NavBadgeCounts {
  inbox: number;
  stale: number;
}

export interface NavBadgeSpec {
  key: NavBadgeKey;
  tone: "primary" | "destructive";
  ariaLabel: (count: number) => string;
}

export interface NavItemSpec {
  to: NavRoutePath;
  label: string;
  icon: LucideIcon;
  section: NavSectionId;
  mobilePlacement: "bar" | "more";
  badge?: NavBadgeSpec;
}

export interface NavSectionSpec {
  id: NavSectionId;
  heading?: string;
}

export const NAV_SECTIONS: readonly NavSectionSpec[] = [
  { id: "primary" },
  { id: "review", heading: "Review" },
  { id: "archive", heading: "Archive" },
];

export const NAV_ITEMS: readonly NavItemSpec[] = [
  {
    to: "/today",
    label: "Today",
    icon: CalendarDays,
    section: "primary",
    mobilePlacement: "bar",
  },
  {
    to: "/inbox",
    label: "Inbox",
    icon: Inbox,
    section: "primary",
    mobilePlacement: "bar",
    badge: {
      key: "inbox",
      tone: "primary",
      ariaLabel: (count) => `${count} in Inbox`,
    },
  },
  {
    to: "/calendar",
    label: "Calendar",
    icon: Calendar,
    section: "primary",
    mobilePlacement: "bar",
  },
  {
    to: "/future-log",
    label: "Future Log",
    icon: CalendarRange,
    section: "primary",
    mobilePlacement: "bar",
  },
  {
    to: "/waiting",
    label: "Waiting",
    icon: Hourglass,
    section: "review",
    mobilePlacement: "more",
  },
  {
    to: "/someday",
    label: "Someday",
    icon: Sparkles,
    section: "review",
    mobilePlacement: "more",
  },
  {
    to: "/stale",
    label: "Stale",
    icon: AlertTriangle,
    section: "review",
    mobilePlacement: "more",
    badge: {
      key: "stale",
      tone: "destructive",
      ariaLabel: (count) => `${count} Stale`,
    },
  },
  {
    to: "/all",
    label: "All",
    icon: List,
    section: "archive",
    mobilePlacement: "more",
  },
  {
    to: "/areas",
    label: "Areas",
    icon: FolderKanban,
    section: "archive",
    mobilePlacement: "more",
  },
];

export interface ResolvedNavBadge {
  count: number;
  tone: "primary" | "destructive";
  ariaLabel: string;
}

export function getNavBadge(
  item: Readonly<NavItemSpec>,
  counts: Readonly<NavBadgeCounts>,
): ResolvedNavBadge | null {
  if (!item.badge) {
    return null;
  }
  const count = counts[item.badge.key];
  if (count <= 0) {
    return null;
  }
  return {
    count,
    tone: item.badge.tone,
    ariaLabel: item.badge.ariaLabel(count),
  };
}

export function getMoreSheetBadge(counts: Readonly<NavBadgeCounts>): ResolvedNavBadge | null {
  for (const item of NAV_ITEMS) {
    if (item.mobilePlacement !== "more") {
      continue;
    }
    const badge = getNavBadge(item, counts);
    if (badge !== null) {
      return badge;
    }
  }
  return null;
}
