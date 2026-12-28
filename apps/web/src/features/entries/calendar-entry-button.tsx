import type { CalendarDayAppearance } from "@housekeeping/domain/calendar";
import { isClosedEntryStatus, isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle, Clock } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { EntryBulletIcon } from "./entry-bullet";

export interface CalendarEntryButtonProps {
  appearance: Pick<CalendarDayAppearance<Entry>, "entry" | "kind" | "isDeadline" | "isDate">;
  today: string;
  selected: boolean;
  /** `cell` fits a Month cell on one line while it is wide; `card` wraps the whole title for a Week column. */
  variant?: "list" | "cell" | "card";
  onSelect: () => void;
}

function renderEntryLeadingIcon({
  entry,
  isDeadline,
  closed,
  variant,
}: Readonly<{
  entry: Entry;
  isDeadline: boolean;
  closed: boolean;
  variant: "list" | "cell" | "card";
}>) {
  if (isDeadline) {
    return (
      <AlertTriangle
        className={cn("size-3.5 shrink-0", closed ? "text-muted-foreground" : "text-destructive")}
        aria-label="Deadline"
      />
    );
  }
  return (
    <EntryBulletIcon
      type={entry.type}
      status={entry.status}
      className={variant === "list" ? "size-4.5 shrink-0" : "size-3.5 shrink-0"}
    />
  );
}

export function CalendarEntryButton({
  appearance,
  today,
  selected,
  variant = "list",
  onSelect,
}: Readonly<CalendarEntryButtonProps>) {
  const { entry, kind, isDeadline, isDate } = appearance;
  const closed = isClosedEntryStatus(entry.status);
  const urgentDeadline =
    isDeadline &&
    !closed &&
    isDeadlineUrgent({
      status: entry.status,
      deadline: entry.deadline,
      today,
    });

  return (
    <button
      type="button"
      data-entry-trigger={entry.id}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "flex w-full min-w-0 items-center gap-1.5 text-left transition-colors",
        variant === "list" &&
          "min-h-11 rounded-md px-3 py-2 text-base/6.5 hover:bg-muted/60 md:text-sm/5.5",
        variant === "cell" &&
          "rounded px-1.5 py-0.5 text-xs @max-[8rem]:flex-wrap @max-[8rem]:gap-y-0",
        variant === "card" && "flex-wrap gap-y-0.5 rounded-md px-2 py-1.5 text-xs",
        selected && "bg-selected font-bold ring-2 ring-primary",
        !selected &&
          variant === "card" &&
          kind === "fixed" &&
          "border border-folder-fixed bg-folder-fixed/40 hover:bg-folder-fixed/55 dark:bg-folder-fixed/30 dark:hover:bg-folder-fixed/40",
        !selected &&
          variant === "card" &&
          kind === "planned" &&
          "border border-dashed border-input/70 bg-folder-planned/30 hover:bg-folder-planned/45 dark:bg-folder-planned/25 dark:hover:bg-folder-planned/35",
        !selected &&
          variant === "cell" &&
          kind === "fixed" &&
          "border border-folder-fixed bg-folder-fixed/45 hover:bg-folder-fixed/65 dark:bg-folder-fixed/35 dark:hover:bg-folder-fixed/45",
        !selected &&
          variant === "cell" &&
          kind === "planned" &&
          "border border-dashed border-input/60 bg-folder-planned/30 hover:bg-folder-planned/45 dark:bg-folder-planned/25 dark:hover:bg-folder-planned/35",
        isDeadline &&
          !closed &&
          (urgentDeadline ? "font-semibold text-destructive" : "text-foreground"),
      )}
    >
      {renderEntryLeadingIcon({ entry, isDeadline, closed, variant })}

      {isDate && entry.time !== null ? (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-muted-foreground">
          {variant === "list" ? <Clock className="size-3" /> : null}
          {entry.time}
        </span>
      ) : null}

      <span
        className={cn(
          variant === "card" ? "basis-full wrap-anywhere" : "truncate",
          // A narrow cell gives the title its own lines, below the icon and time.
          variant === "cell" &&
            "@max-[8rem]:line-clamp-2 @max-[8rem]:basis-full @max-[8rem]:whitespace-normal @max-[8rem]:wrap-anywhere",
          closed && "text-muted-foreground line-through",
        )}
      >
        {isDeadline ? `Deadline: ${entry.title}` : entry.title}
      </span>
    </button>
  );
}
