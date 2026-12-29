import { Ban, Cloud, Hourglass } from "lucide-react";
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

export function EntryRowActions({ entry, isPending, onPatch }: Readonly<EntryRowActionProps>) {
  const isWaiting = entry.status === "waiting";
  const isSomeday = entry.status === "someday";
  const isDropped = entry.status === "dropped";
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-0.5">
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
          "flex size-11 items-center justify-center rounded-md transition-colors hover-only:size-8 disabled:opacity-50",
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
          "flex size-11 items-center justify-center rounded-md transition-colors hover-only:size-8 disabled:opacity-50",
          isSomeday
            ? "bg-secondary text-secondary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <Cloud className="size-4" />
      </button>

      <button
        type="button"
        title={isDropped ? "Reopen" : "Drop"}
        aria-label={isDropped ? `Reopen ${entry.title}` : `Drop ${entry.title}`}
        aria-pressed={isDropped}
        disabled={isPending}
        onClick={() => onPatch({ status: isDropped ? "open" : "dropped" })}
        className={cn(
          "flex size-11 items-center justify-center rounded-md transition-colors hover-only:size-8 disabled:opacity-50",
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
