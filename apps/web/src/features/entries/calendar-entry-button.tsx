import type { CalendarDayAppearance } from "@housekeeping/domain/calendar";
import { isClosedEntryStatus, isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle, Clock } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { EntryBulletIcon } from "./entry-bullet";

type CalendarEntryVariant = "list" | "cell" | "card" | "chip";

export interface CalendarEntryButtonProps {
  appearance: Pick<CalendarDayAppearance<Entry>, "entry" | "kind" | "isDeadline" | "isDate">;
  today: string;
  selected: boolean;
  /** `cell` fits a Month cell on one line while it is wide; `card` wraps the whole title for a Week column; `chip` is an inline Any day chip. */
  variant?: CalendarEntryVariant;
  onSelect: () => void;
}

function renderEntryLeadingIcon({
  entry,
  isDeadline,
  isUrgent,
  closed,
  variant,
}: Readonly<{
  entry: Entry;
  isDeadline: boolean;
  isUrgent: boolean;
  closed: boolean;
  variant: CalendarEntryVariant;
}>) {
  if (isDeadline && isUrgent) {
    return <AlertTriangle className="size-3.5 shrink-0 text-destructive" aria-label="Deadline" />;
  }
  return (
    <EntryBulletIcon
      type={entry.type}
      status={entry.status}
      className={cn(
        variant === "list" ? "size-4.5 shrink-0" : "size-3.5 shrink-0",
        closed && "text-muted-foreground",
      )}
    />
  );
}

const CALENDAR_KIND_CLASS = {
  fixed:
    "border border-folder-fixed bg-folder-fixed/40 hover:bg-folder-fixed/55 dark:bg-folder-fixed/30 dark:hover:bg-folder-fixed/40",
  planned:
    "border border-dashed border-input bg-folder-planned/30 hover:bg-folder-planned/45 dark:bg-folder-planned/25 dark:hover:bg-folder-planned/35",
} as const satisfies Record<CalendarDayAppearance<Entry>["kind"], string>;

const SELECTED_BORDER_CLASS = {
  fixed: "border border-folder-fixed",
  planned: "border border-dashed border-input",
} as const satisfies Record<CalendarDayAppearance<Entry>["kind"], string>;

const VARIANT_CLASS = {
  list: "flex w-full min-w-0 items-center gap-1.5 text-left transition-colors min-h-11 rounded-md px-3 py-2 text-base/6.5 font-medium hover:bg-muted/60 md:text-sm/5.5",
  cell: "flex w-full min-w-0 items-center gap-1.5 text-left transition-colors rounded px-1.5 py-0.5 text-xs font-medium @max-[8rem]:flex-wrap @max-[8rem]:gap-y-0 @max-[8rem]:px-1",
  card: "flex w-full min-w-0 items-center gap-1.5 text-left transition-colors flex-wrap gap-y-0.5 rounded-md px-2 py-1.5 text-xs font-medium",
  chip: "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-left text-xs font-medium transition-colors",
} as const satisfies Record<CalendarEntryVariant, string>;

const TITLE_CLASS = {
  list: "truncate",
  // A narrow cell gives the title its own lines, below the icon and time.
  cell: "truncate @max-[8rem]:line-clamp-2 @max-[8rem]:basis-full @max-[8rem]:whitespace-normal @max-[8rem]:wrap-break-word",
  card: "basis-full wrap-anywhere @max-4xl:hyphens-auto @max-4xl:[hyphenate-limit-chars:10_4_3]",
  chip: "",
} as const satisfies Record<CalendarEntryVariant, string>;

function getSurfaceClass({
  kind,
  variant,
  selected,
}: Readonly<{
  kind: CalendarDayAppearance<Entry>["kind"];
  variant: CalendarEntryVariant;
  selected: boolean;
}>) {
  if (!selected) {
    return variant === "list" ? undefined : CALENDAR_KIND_CLASS[kind];
  }
  return cn(
    variant !== "list" && SELECTED_BORDER_CLASS[kind],
    "bg-selected font-bold ring-2 ring-primary",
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
  const isUrgent = isDeadlineUrgent({ status: entry.status, deadline: entry.deadline, today });

  return (
    <button
      type="button"
      data-entry-trigger={entry.id}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        VARIANT_CLASS[variant],
        getSurfaceClass({ kind, variant, selected }),
        isDeadline &&
          !closed &&
          (isUrgent ? "font-semibold text-destructive" : "text-muted-foreground"),
      )}
    >
      {renderEntryLeadingIcon({ entry, isDeadline, isUrgent, closed, variant })}

      {isDate && entry.time !== null ? (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-muted-foreground">
          {variant === "list" ? <Clock className="size-3" /> : null}
          {entry.time}
        </span>
      ) : null}

      <span className={cn(TITLE_CLASS[variant], closed && "text-muted-foreground line-through")}>
        {isDeadline ? `Deadline: ${entry.title}` : entry.title}
      </span>
    </button>
  );
}
