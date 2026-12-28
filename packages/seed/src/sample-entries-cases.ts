import {
  DEFAULT_PERSONAL_AREA_NAME,
  DEFAULT_WORK_AREA_NAME,
} from "@housekeeping/database/seed-areas";
import type { EntryStatus, EntryType } from "@housekeeping/domain/entry";

export type AreaKey = "personal" | "work" | "home" | "health" | "finance" | "community";

export interface CustomAreaCase {
  key: Exclude<AreaKey, "personal" | "work">;
  name: string;
}

export const defaultAreaNames: Readonly<Record<"personal" | "work", string>> = {
  personal: DEFAULT_PERSONAL_AREA_NAME,
  work: DEFAULT_WORK_AREA_NAME,
};

export const customAreaCases: readonly CustomAreaCase[] = [
  { key: "home", name: "Home & Maintenance" },
  { key: "health", name: "Health" },
  { key: "finance", name: "Finance" },
  { key: "community", name: "Community Volunteering & Neighborhood Projects" },
];

export const tagNames = [
  "deep-work",
  "quick-win",
  "errands",
  "finance-review",
  "home-repair",
  "health-checkup",
  "reading",
  "follow-up",
  "annual-household-budget-planning",
  "long-term-neighborhood-initiatives",
  "waiting-on-external-vendor",
] as const;

export type TagName = (typeof tagNames)[number];

export interface RelativeDayDate {
  precision: "day";
  daysFromToday: number;
}

export interface RelativeMonthDate {
  precision: "month";
  monthsFromToday: number;
}

export type RelativeEntryDate = RelativeDayDate | RelativeMonthDate;

export interface EntryCase {
  title: string;
  body?: string;
  type: EntryType;
  status: EntryStatus;
  area: AreaKey;
  tags?: readonly TagName[];
  date?: RelativeEntryDate;
  time?: string;
  deadlineDaysFromToday?: number;
  closedDaysFromToday?: number;
}

export const entryCases: readonly EntryCase[] = [
  // Today
  {
    title: "Draft quarterly roadmap memo",
    body: "Outline goals, key risks, and open questions before sharing with the team.",
    type: "task",
    status: "open",
    area: "work",
    tags: ["deep-work", "follow-up"],
    date: { precision: "day", daysFromToday: 0 },
    time: "09:30",
  },
  {
    title: "Design review sync",
    body: "Walk through weekly reset filter states and keyboard shortcuts.",
    type: "event",
    status: "open",
    area: "work",
    tags: ["deep-work"],
    date: { precision: "day", daysFromToday: 0 },
    time: "14:00",
  },
  {
    title: "Idea for simplifying pantry rotation checklist",
    body: "Group dry goods by shelf height and mark opening dates on jars.",
    type: "note",
    status: "open",
    area: "home",
    tags: ["quick-win"],
    date: { precision: "day", daysFromToday: 0 },
  },
  {
    title: "Submit monthly expense receipts",
    body: "Include transit passes and conference lunch invoice.",
    type: "task",
    status: "open",
    area: "finance",
    tags: ["finance-review", "quick-win", "annual-household-budget-planning"],
    date: { precision: "day", daysFromToday: -2 },
    deadlineDaysFromToday: 3,
  },

  // Inbox (undated open)
  {
    title: "Buy replacement water filter cartridges",
    type: "task",
    status: "open",
    area: "personal",
  },
  {
    title: "Book recommendation: Thinking in Systems",
    body: "Mentioned during the architecture retrospective for feedback-loop examples.",
    type: "note",
    status: "open",
    area: "work",
    tags: ["reading"],
  },
  {
    title:
      "Research and compare renewable energy electricity tariffs before current fixed contract expires",
    type: "task",
    status: "open",
    area: "home",
  },

  // Stale (open task/event > 7 days overdue) and an old note (never stale)
  {
    title: "Tighten loose hinge on kitchen cabinet door",
    body: "Need #2 Phillips driver and wood filler from toolbox.",
    type: "task",
    status: "open",
    area: "home",
    tags: ["home-repair"],
    date: { precision: "day", daysFromToday: -10 },
  },
  {
    title: "Annual dental checkup booking",
    type: "event",
    status: "open",
    area: "health",
    date: { precision: "day", daysFromToday: -14 },
  },
  {
    title: "Reconcile utility autopay statements",
    type: "task",
    status: "open",
    area: "finance",
    tags: ["finance-review"],
    date: { precision: "month", monthsFromToday: -2 },
  },
  {
    title: "Reflections from neighborhood garden meetup",
    body: "Raised beds near the east fence get full morning sun until noon.",
    type: "note",
    status: "open",
    area: "community",
    date: { precision: "day", daysFromToday: -12 },
  },

  // Waiting
  {
    title: "Signed lease renewal from landlord",
    body: "Sent updated addendum by email; follow up if no reply before deadline.",
    type: "task",
    status: "waiting",
    area: "home",
    tags: ["follow-up", "waiting-on-external-vendor"],
    deadlineDaysFromToday: 5,
  },
  {
    title: "Insurance reimbursement confirmation",
    body: "Claim reference submitted via portal; waiting on settlement letter.",
    type: "task",
    status: "waiting",
    area: "health",
    tags: ["health-checkup"],
  },

  // Someday
  {
    title: "Build a cedar raised herb planter box",
    type: "task",
    status: "someday",
    area: "personal",
  },
  {
    title: "Neighborhood tool library proposal",
    body: "Sketch inventory list and borrowing rules for next seasonal meeting.",
    type: "note",
    status: "someday",
    area: "community",
    tags: ["long-term-neighborhood-initiatives"],
  },

  // Future Log (upcoming months including next year)
  {
    title: "Review annual household budget allocation",
    body: "Compare utilities, insurance, and savings contributions year-over-year.",
    type: "task",
    status: "open",
    area: "finance",
    tags: ["annual-household-budget-planning"],
    date: { precision: "month", monthsFromToday: 1 },
  },
  {
    title: "Routine blood panel appointment",
    type: "event",
    status: "open",
    area: "health",
    tags: ["health-checkup"],
    date: { precision: "day", daysFromToday: 60 },
    time: "10:00",
  },
  {
    title: "Coordinate spring park cleanup volunteers",
    type: "task",
    status: "open",
    area: "community",
    tags: ["errands", "long-term-neighborhood-initiatives"],
    date: { precision: "month", monthsFromToday: 4 },
  },
  {
    title: "Passport renewal check ahead of next year",
    type: "event",
    status: "open",
    area: "personal",
    date: { precision: "month", monthsFromToday: 13 },
  },

  // Done today
  {
    title: "Send the signed lease to the landlord",
    type: "task",
    status: "done",
    area: "home",
    date: { precision: "day", daysFromToday: 0 },
    closedDaysFromToday: 0,
  },
  {
    title: "จ่ายค่าน้ำค่าไฟและค่าอินเทอร์เน็ตของเดือนนี้ให้เรียบร้อย",
    type: "task",
    status: "done",
    area: "personal",
    tags: ["errands"],
    closedDaysFromToday: 0,
  },

  // Closed (All view)
  {
    title: "Publish team onboarding guide updates",
    body: "Added local database reset and seeding commands.",
    type: "task",
    status: "done",
    area: "work",
    tags: ["quick-win"],
    date: { precision: "day", daysFromToday: -1 },
    closedDaysFromToday: -1,
  },
  {
    title: "Coffee catch-up with Sam",
    type: "event",
    status: "done",
    area: "personal",
    date: { precision: "day", daysFromToday: -3 },
    time: "16:00",
    closedDaysFromToday: -3,
  },
  {
    title: "Compare smart thermostat upgrade models",
    body: "Dropped because current programmable unit still works reliably.",
    type: "task",
    status: "dropped",
    area: "home",
    tags: ["home-repair"],
    closedDaysFromToday: -5,
  },
];
