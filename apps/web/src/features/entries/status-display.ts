import type { LucideIcon } from "lucide-react";
import { Ban, Check, Hourglass, Sparkles } from "lucide-react";
import type { EntryStatus } from "@/core/api/generated/types.gen";

/** The statuses offered as one-tap actions, in order. */
export const STATUS_ACTIONS = ["done", "waiting", "someday", "dropped"] as const;

export const STATUS_DISPLAY: Record<EntryStatus, { label: string; icon: LucideIcon | null }> = {
  open: { label: "Open", icon: null },
  waiting: { label: "Waiting", icon: Hourglass },
  someday: { label: "Someday", icon: Sparkles },
  done: { label: "Done", icon: Check },
  dropped: { label: "Dropped", icon: Ban },
};
