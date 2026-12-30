import { Ban, Cloud, Hourglass } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { getLocalToday } from "./dates";
import type { RowActionStatus } from "./entry-row-actions-model";
import { getRowStatusActions } from "./entry-row-actions-model";
import { QuickDatePopover } from "./quick-date-popover";
import type { EntryRowPatch } from "./use-entry-row-patch";

export interface EntryRowActionsProps {
  entry: Entry;
  isPending: boolean;
  onPatch: (patch: Readonly<EntryRowPatch>) => Promise<void>;
}

const ACTION_ICONS: Record<RowActionStatus, typeof Hourglass> = {
  waiting: Hourglass,
  someday: Cloud,
  dropped: Ban,
};

export function EntryRowActions({ entry, isPending, onPatch }: Readonly<EntryRowActionsProps>) {
  const actions = getRowStatusActions(entry);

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

      {actions.map((action) => {
        const Icon = ACTION_ICONS[action.status];
        const isDestructive = action.status === "dropped";
        const hoverTone = isDestructive ? "hover:text-destructive" : "hover:text-foreground";
        const stateClassName = action.active
          ? "border-primary/45 tint"
          : cn("border-transparent text-muted-foreground hover:bg-muted", hoverTone);
        return (
          <button
            key={action.status}
            type="button"
            title={action.label}
            aria-label={action.ariaLabel}
            aria-pressed={action.active}
            disabled={isPending}
            onClick={() => onPatch({ status: action.nextStatus })}
            className={cn(
              "flex size-11 items-center justify-center rounded-md border transition-colors hover-only:size-8 disabled:opacity-50",
              stateClassName,
            )}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
