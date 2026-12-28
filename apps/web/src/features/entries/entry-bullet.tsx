import type { ReactNode } from "react";
import type { EntryStatus, EntryType } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import type { EntryRowActionProps } from "./entry-row-actions";
import { STATUS_DISPLAY } from "./status-display";

const TYPE_SHAPES = {
  task: <circle cx="10" cy="10" r="4" fill="currentColor" stroke="none" />,
  event: <circle cx="10" cy="10" r="5" />,
  note: <path d="M3.5 10h13" />,
} as const satisfies Record<EntryType, ReactNode>;

const STATUS_SHAPES: Partial<Record<EntryStatus, ReactNode>> = {
  waiting: <path d="M7 4.5v11M13 4.5v11" />,
  done: <path d="m4.5 4.5 11 11M15.5 4.5l-11 11" />,
};

export interface EntryBulletIconProps {
  type: EntryType;
  status: EntryStatus;
  className?: string;
}

/** Draws the bullet glyph for a given Entry type and status without a button wrapper. */
export function EntryBulletIcon({
  type,
  status,
  className = "size-5",
}: Readonly<EntryBulletIconProps>) {
  const StatusIcon =
    status === "someday" || status === "dropped" ? STATUS_DISPLAY[status].icon : null;
  if (StatusIcon !== null) {
    return <StatusIcon aria-hidden="true" className={cn("size-4", className)} />;
  }
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      className={className}
    >
      {STATUS_SHAPES[status] ?? TYPE_SHAPES[type]}
    </svg>
  );
}

/** Shows what an Entry is, and marks it Done or reopens it. */
export function EntryBullet({ entry, isPending, onPatch }: Readonly<EntryRowActionProps>) {
  const isDone = entry.status === "done";
  return (
    <button
      type="button"
      title={isDone ? "Reopen" : "Mark done"}
      aria-label={isDone ? `Reopen ${entry.title}` : `Mark ${entry.title} done`}
      onClick={() => onPatch({ status: isDone ? "open" : "done" })}
      disabled={isPending}
      className={cn(
        // The overlay is a 44px touch area; with a mouse it stays inside the shorter rows.
        "relative flex size-5 shrink-0 items-center justify-center rounded-full transition-colors after:absolute after:-inset-3 hover-only:md:after:-inset-2",
        "hover:bg-secondary hover:text-secondary-foreground disabled:opacity-50",
      )}
    >
      <EntryBulletIcon type={entry.type} status={entry.status} />
    </button>
  );
}
