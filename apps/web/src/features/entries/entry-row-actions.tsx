import { Ban, Check, Hourglass, Sparkles } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { getLocalToday } from "./dates";
import { QuickDatePopover } from "./quick-date-popover";
import type { EntryRowPatch } from "./use-entry-row-patch";

export interface EntryRowActionProps {
  entry: Entry;
  isPending: boolean;
  onPatch: (patch: Readonly<EntryRowPatch>) => Promise<void>;
}

export function EntryDoneToggle({ entry, isPending, onPatch }: Readonly<EntryRowActionProps>) {
  const isDone = entry.status === "done";
  return (
    <button
      type="button"
      aria-label={isDone ? `Reopen ${entry.title}` : `Mark ${entry.title} done`}
      onClick={() => onPatch({ status: isDone ? "open" : "done" })}
      disabled={isPending}
      className={cn(
        "relative flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors after:absolute after:-inset-2.5",
        isDone
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input hover:border-primary",
      )}
    >
      {isDone ? <Check className="size-3" /> : null}
    </button>
  );
}

export function EntryRowActions({ entry, isPending, onPatch }: Readonly<EntryRowActionProps>) {
  const isWaiting = entry.status === "waiting";
  const isSomeday = entry.status === "someday";
  const isDropped = entry.status === "dropped";
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <QuickDatePopover
        entryTitle={entry.title}
        date={entry.date}
        time={entry.time}
        today={getLocalToday()}
        disabled={isPending}
        onApply={onPatch}
      />

      <button
        type="button"
        title={isWaiting ? "Reopen from Waiting" : "Waiting"}
        aria-label={
          isWaiting ? `Reopen ${entry.title} from Waiting` : `Move ${entry.title} to Waiting`
        }
        aria-pressed={isWaiting}
        disabled={isPending}
        onClick={() => onPatch({ status: isWaiting ? "open" : "waiting" })}
        className={cn(
          "rounded-md p-2 transition-colors disabled:opacity-50",
          isWaiting
            ? "bg-secondary text-secondary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <Hourglass className="size-4" />
      </button>

      <button
        type="button"
        title={isSomeday ? "Reopen from Someday" : "Someday"}
        aria-label={
          isSomeday ? `Reopen ${entry.title} from Someday` : `Move ${entry.title} to Someday`
        }
        aria-pressed={isSomeday}
        disabled={isPending}
        onClick={() => onPatch({ status: isSomeday ? "open" : "someday" })}
        className={cn(
          "rounded-md p-2 transition-colors disabled:opacity-50",
          isSomeday
            ? "bg-secondary text-secondary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <Sparkles className="size-4" />
      </button>

      <button
        type="button"
        title={isDropped ? "Reopen" : "Drop"}
        aria-label={isDropped ? `Reopen ${entry.title}` : `Drop ${entry.title}`}
        aria-pressed={isDropped}
        disabled={isPending}
        onClick={() => onPatch({ status: isDropped ? "open" : "dropped" })}
        className={cn(
          "rounded-md p-2 transition-colors disabled:opacity-50",
          isDropped
            ? "bg-muted text-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-destructive",
        )}
      >
        <Ban className="size-4" />
      </button>
    </div>
  );
}
