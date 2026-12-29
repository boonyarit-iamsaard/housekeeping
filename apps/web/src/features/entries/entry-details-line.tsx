import { Clock } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { formatDisplayDate } from "./dates";
import { DeadlineLabel } from "./deadline-label";
import type { EntryDetailsOmissions } from "./entry-details";
import { buildEntryDetailKinds } from "./entry-details";
import { OverdueLabel } from "./overdue-label";
import { STATUS_DISPLAY } from "./status-display";

export interface EntryDetailsLineProps extends EntryDetailsOmissions {
  entry: Entry;
  today: string;
  className?: string;
}

/**
 * Single-line entry details in fixed order:
 * lateness, Deadline, Date & Time, Status, Area, Tags.
 * Trailing items truncate first so pressing signals stay readable.
 */
export function EntryDetailsLine({
  entry,
  today,
  omitStatus,
  omitMonthDate,
  className,
}: Readonly<EntryDetailsLineProps>) {
  const kinds = buildEntryDetailKinds(entry, { omitStatus, omitMonthDate });
  const { label: statusLabel, icon: StatusIcon } = STATUS_DISPLAY[entry.status];
  const hasTags = kinds.includes("tags");
  const trailingText = hasTags
    ? [entry.area.name, ...entry.tags.map((tag) => `#${tag.name}`)].join(" ")
    : entry.area.name;

  return (
    <div
      className={cn(
        "flex min-w-0 flex-nowrap items-center gap-x-2.5 overflow-hidden whitespace-nowrap text-xs text-muted-foreground",
        className,
      )}
    >
      {kinds.includes("lateness") ? <OverdueLabel entry={entry} /> : null}

      {kinds.includes("deadline") ? (
        <DeadlineLabel entry={entry} today={today} prefix="Deadline " />
      ) : null}

      {kinds.includes("date") && entry.date !== null ? (
        <span className="shrink-0">{formatDisplayDate(entry.date)}</span>
      ) : null}

      {kinds.includes("time") && entry.time !== null ? (
        <span className="inline-flex shrink-0 items-center gap-1">
          <Clock aria-hidden="true" className="size-3 shrink-0" />
          {entry.time}
        </span>
      ) : null}

      {kinds.includes("status") ? (
        <span className="inline-flex shrink-0 items-center gap-1">
          {StatusIcon === null ? null : (
            <StatusIcon aria-hidden="true" className="size-3 shrink-0" />
          )}
          {statusLabel}
        </span>
      ) : null}

      <span className="min-w-0 truncate">{trailingText}</span>
    </div>
  );
}
