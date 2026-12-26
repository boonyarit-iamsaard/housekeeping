// PROTOTYPE: in-memory sample entries and view rules. Delete once a variant wins.
import {
  addCalendarDays,
  addCalendarMonths,
  computeOverdueSignals,
  isClosedEntryStatus,
  isDeadlineUrgent,
} from "@housekeeping/domain/entry";
import type { Entry } from "@/core/api/generated/types.gen";

export type ProtoView =
  | "today"
  | "inbox"
  | "calendar"
  | "future-log"
  | "waiting"
  | "someday"
  | "stale"
  | "all"
  | "review";

export interface Proto {
  entries: Entry[];
  today: string;
  view: ProtoView;
  setView: (view: ProtoView) => void;
  update: (ids: readonly string[], patch: Readonly<Partial<Entry>>) => void;
  add: (fields: Readonly<Partial<Entry> & { title: string }>) => void;
}

export const AREAS = [
  { id: "personal", name: "Personal" },
  { id: "work", name: "Work" },
  { id: "home", name: "Home" },
];

export function makeEntry(fields: Readonly<Partial<Entry> & { title: string }>): Entry {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    body: "",
    type: "task",
    status: "open",
    area: { id: "personal", name: "Personal" },
    tags: [],
    date: null,
    time: null,
    deadline: null,
    daysOverdue: null,
    isStale: false,
    closedAt: null,
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
}

export function withSignals(entry: Readonly<Entry>, today: string): Entry {
  return {
    ...entry,
    ...computeOverdueSignals({ type: entry.type, status: entry.status, date: entry.date, today }),
  };
}

export function sampleEntries(today: string): Entry[] {
  const day = (offset: number) => addCalendarDays(today, offset);
  const month = (offset: number) => addCalendarMonths(today, offset);
  const work = { id: "work", name: "Work" };
  const home = { id: "home", name: "Home" };
  const tag = (...names: string[]) => names.map((name) => ({ id: name, name }));
  const rows: (Partial<Entry> & { title: string })[] = [
    {
      title: "Renew passport",
      date: day(-2),
      deadline: day(4),
      tags: tag("errand"),
      body: "Bring the old passport and two photos.",
    },
    {
      title: "Send quarterly summary",
      date: today,
      deadline: day(1),
      area: work,
      tags: tag("writing"),
    },
    { title: "Dentist", type: "event", date: today, time: "14:30" },
    { title: "Pick up dry cleaning", date: today, tags: tag("errand") },
    { title: "Review the backup restore steps", date: today, area: work },
    { title: "Replace the kitchen tap washer", date: day(-4), area: home, tags: tag("repair") },
    { title: "Door code changed to the new keypad", type: "note", date: today, area: home },
    { title: "Look into a standing desk" },
    { title: "Ask about the parking permit", area: home },
    { title: "Podcast on soil and composting", type: "note" },
    { title: "Cancel the unused cloud storage plan", tags: tag("money") },
    { title: "Draft talk outline for the spring meetup", area: work, tags: tag("writing") },
    { title: "Landlord to confirm boiler visit", status: "waiting", deadline: day(6), area: home },
    { title: "Refund for the returned headphones", status: "waiting", tags: tag("money") },
    { title: "Contract comments from legal", status: "waiting", date: day(3), area: work },
    { title: "Learn to bake sourdough", status: "someday" },
    { title: "Walk the coastal trail end to end", status: "someday", tags: tag("travel") },
    { title: "Digitize the old photo albums", status: "someday", area: home },
    { title: "Sort the cable drawer", date: day(-19), area: home },
    { title: "Reply to the alumni survey", date: day(-12) },
    { title: "Update the project handbook", date: day(-9), area: work, tags: tag("writing") },
    { title: "Team planning", type: "event", date: day(2), time: "10:00", area: work },
    { title: "Water filter replacement", date: day(2), area: home, tags: tag("repair") },
    { title: "Dinner with Mai", type: "event", date: day(3), time: "19:00" },
    { title: "Book train tickets", date: day(5), deadline: day(7), tags: tag("travel") },
    { title: "Library books due back", date: day(6), tags: tag("errand") },
    { title: "Car service", type: "event", date: day(9), time: "09:00", area: home },
    {
      title: "Prepare the budget review",
      date: day(11),
      deadline: day(14),
      area: work,
      tags: tag("money"),
    },
    { title: "Flu shot", type: "event", date: day(16), time: "11:15" },
    { title: "Weekend in the hills", type: "event", date: day(23), tags: tag("travel") },
    { title: "Finish the reading backlog", date: month(0) },
    { title: "Compare broadband plans", date: month(0), area: home, tags: tag("money") },
    { title: "Write thank-you notes", date: month(0) },
    {
      title: "File the tax return",
      date: month(2),
      deadline: `${month(3)}-15`,
      tags: tag("money"),
    },
    { title: "Deep clean the oven", date: month(1), area: home },
    { title: "Plan the summer trip", date: month(4), tags: tag("travel") },
    { title: "Renew home insurance", date: month(7), area: home, tags: tag("money") },
    { title: "Conference talk", type: "event", date: `${month(5)}-12`, area: work },
    { title: "Passport photos", date: day(-3), status: "done", closedAt: `${day(-3)}T09:00:00Z` },
    {
      title: "Join the evening pottery class",
      date: day(-6),
      status: "dropped",
      closedAt: `${day(-5)}T09:00:00Z`,
    },
  ];
  return rows.map((row, index) =>
    makeEntry({
      ...row,
      id: `sample-${index}`,
      createdAt: `${day(-Math.floor(index / 3))}T08:00:00Z`,
    }),
  );
}

export function isActive(entry: Readonly<Entry>): boolean {
  return entry.status === "open" || entry.status === "waiting";
}

export function isMonthDate(date: string | null): boolean {
  return date?.length === 7;
}

export function isInView(
  view: ProtoView,
  { entry, today }: Readonly<{ entry: Entry; today: string }>,
): boolean {
  const { status, type, date, deadline } = entry;
  const open = status === "open";
  switch (view) {
    case "today":
      return (
        isDeadlineUrgent({ status, deadline, today }) ||
        (open && type === "note" && date === today) ||
        (open && type !== "note" && (date === today || (entry.daysOverdue ?? 0) > 0))
      );
    case "inbox":
      return open && date === null;
    case "waiting":
    case "someday":
      return status === view;
    case "stale":
      return entry.isStale;
    case "calendar":
    case "future-log":
      return isActive(entry) && date !== null && date.slice(0, 7) >= today.slice(0, 7);
    case "review":
      return ["inbox", "waiting", "stale", "someday"].some((step) =>
        isInView(step as ProtoView, { entry, today }),
      );
    default:
      return true;
  }
}

export function entriesIn(
  view: ProtoView,
  { entries, today }: Readonly<Pick<Proto, "entries" | "today">>,
) {
  return entries.filter((entry) => isInView(view, { entry, today }));
}

/** Entries shown on one calendar day: planned that day, or due that day. */
export function entriesOn(day: string, entries: readonly Entry[]): Entry[] {
  return entries
    .filter(
      (entry) =>
        !isClosedEntryStatus(entry.status) && (entry.date === day || entry.deadline === day),
    )
    .sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));
}

/** Fixed can't move without a cost: Events, timed entries, Deadlines. The rest is only a plan. */
export function splitDay(day: string, entries: readonly Entry[]) {
  const isFixed = (entry: Entry) =>
    entry.deadline === day || entry.type === "event" || entry.time !== null;
  return {
    fixed: entries.filter(isFixed),
    planned: entries.filter((entry) => !isFixed(entry)),
  };
}

function toLocalDate(iso: string): Date {
  return new Date(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10) || "1"),
  );
}

export function format(iso: string, options: Readonly<Intl.DateTimeFormatOptions>): string {
  return new Intl.DateTimeFormat("en-GB", options).format(toLocalDate(iso));
}

export function startOfWeek(iso: string): string {
  return addCalendarDays(iso, -((toLocalDate(iso).getDay() + 6) % 7));
}

export function weekDays(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, index) => addCalendarDays(start, index));
}

/** Whole Monday-first weeks covering a month. */
export function monthDays(month: string): string[] {
  const start = startOfWeek(`${month}-01`);
  const next = `${addCalendarMonths(month, 1)}-01`;
  const days: string[] = [];
  for (
    let cursor = start;
    cursor < next || days.length % 7 !== 0;
    cursor = addCalendarDays(cursor, 1)
  ) {
    days.push(cursor);
  }
  return days;
}
