import type { LucideIcon } from "lucide-react";
import { Ban, Check, Cloud, Hourglass } from "lucide-react";
import type { Entry, EntryStatus, EntryType } from "@/core/api/generated/types.gen";

/** The statuses offered as one-tap actions, in order. */
export const STATUS_ACTIONS = ["done", "waiting", "someday", "dropped"] as const;

export const STATUS_DISPLAY: Record<EntryStatus, { label: string; icon: LucideIcon | null }> = {
  open: { label: "Open", icon: null },
  waiting: { label: "Waiting", icon: Hourglass },
  someday: { label: "Someday", icon: Cloud },
  done: { label: "Done", icon: Check },
  dropped: { label: "Dropped", icon: Ban },
};

const TYPE_LABELS: Record<EntryType, string> = { task: "Task", event: "Event", note: "Note" };

/** What the bullet shows, in words, for a row's accessible description. */
export function describeEntryKind({ type, status }: Pick<Entry, "type" | "status">): string {
  return `${TYPE_LABELS[type]}, ${STATUS_DISPLAY[status].label}`;
}
