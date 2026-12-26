// PROTOTYPE: labels, icons and date wording shared by all variants.
import { addCalendarDays, addCalendarMonths } from "@housekeeping/domain/entry";
import {
  Ban,
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Check,
  Hourglass,
  Inbox,
  Leaf,
  List,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { EntryStatus } from "@/core/api/generated/types.gen";
import type { ProtoView } from "./data";
import { format, isMonthDate } from "./data";

export const VIEW_META: Record<ProtoView, { label: string; icon: LucideIcon; empty: string }> = {
  today: { label: "Today", icon: CalendarDays, empty: "Nothing left for today." },
  inbox: { label: "Inbox", icon: Inbox, empty: "Inbox is clear. New captures land here." },
  calendar: { label: "Calendar", icon: Calendar, empty: "Nothing planned." },
  "future-log": { label: "Future Log", icon: CalendarRange, empty: "Nothing planned." },
  waiting: { label: "Waiting", icon: Hourglass, empty: "You are not waiting on anything." },
  someday: { label: "Someday", icon: Sparkles, empty: "No parked ideas." },
  stale: { label: "Stale", icon: CalendarClock, empty: "Nothing has gone stale." },
  all: { label: "All", icon: List, empty: "No entries match." },
  review: { label: "Review", icon: Leaf, empty: "Everything is reviewed." },
};

export const STATUS_META: Record<EntryStatus, { label: string; icon: LucideIcon }> = {
  open: { label: "Open", icon: RotateCcw },
  waiting: { label: "Waiting", icon: Hourglass },
  someday: { label: "Someday", icon: Sparkles },
  done: { label: "Done", icon: Check },
  dropped: { label: "Dropped", icon: Ban },
};

export function displayDate(date: string, today: string): string {
  if (isMonthDate(date)) {
    return format(date, { month: "short", year: "numeric" });
  }
  if (date === today) {
    return "Today";
  }
  if (date === addCalendarDays(today, 1)) {
    return "Tomorrow";
  }
  return format(date, { weekday: "short", day: "numeric", month: "short" });
}

export function datePresets(today: string) {
  return [
    { label: "Today", date: today },
    { label: "Tomorrow", date: addCalendarDays(today, 1) },
    { label: "Next week", date: addCalendarDays(today, 7) },
    { label: "This month", date: addCalendarMonths(today, 0) },
    { label: "Next month", date: addCalendarMonths(today, 1) },
    { label: "Clear date", date: null },
  ];
}
