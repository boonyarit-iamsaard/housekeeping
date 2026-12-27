import type { CalendarDayAppearance } from "@housekeeping/domain/calendar";
import { isClosedEntryStatus, isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle, Calendar, Clock, FileText } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";

export interface CalendarEntryButtonProps {
  appearance: Pick<CalendarDayAppearance<Entry>, "entry" | "isDeadline" | "isDate">;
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
}: Readonly<{ entry: Entry; isDeadline: boolean; closed: boolean }>) {
  if (isDeadline) {
    return (
      <AlertTriangle
        className={cn("size-3 shrink-0", closed ? "text-muted-foreground" : "text-destructive")}
        aria-label="Deadline"
      />
    );
  }
  if (entry.type === "event") {
    return <Calendar className="size-3 shrink-0 text-primary" aria-label="Event" />;
  }
  if (entry.type === "note") {
    return <FileText className="size-3 shrink-0 text-muted-foreground" aria-label="Note" />;
  }
  return null;
}

export function CalendarEntryButton({
  appearance,
  today,
  selected,
  variant = "list",
  onSelect,
}: Readonly<CalendarEntryButtonProps>) {
  const { entry, isDeadline, isDate } = appearance;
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
        "flex w-full min-w-0 items-center gap-1.5 rounded text-left transition-colors",
        variant === "list" && "px-3 py-2 text-sm",
        variant === "cell" && "px-1.5 py-0.5 text-xs @max-[8rem]:flex-wrap @max-[8rem]:gap-y-0",
        variant === "card" && "flex-wrap gap-y-0.5 border px-2 py-1.5 text-xs",
        selected && "bg-secondary/70",
        !selected &&
          entry.type === "event" &&
          !closed &&
          "bg-secondary/50 text-secondary-foreground hover:bg-secondary/70",
        !selected && (entry.type !== "event" || closed) && "hover:bg-muted",
        isDeadline && !closed && (urgentDeadline ? "text-destructive" : "text-foreground"),
      )}
    >
      {renderEntryLeadingIcon({ entry, isDeadline, closed })}

      {isDate && entry.time !== null ? (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-muted-foreground">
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
