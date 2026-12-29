import { isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle } from "lucide-react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { formatDisplayDate } from "./dates";

export interface DeadlineLabelProps {
  entry: Pick<Entry, "status" | "deadline">;
  today: string;
  /** Optional prefix such as `"Deadline "`. Omit inside a column already titled `Deadline`. */
  prefix?: string;
  formatDate?: (deadline: string, today: string) => string;
  className?: string;
}

/**
 * Red and the warning triangle mark an urgent Deadline only.
 * All other Deadlines render as plain muted text.
 */
export function DeadlineLabel({
  entry,
  today,
  prefix = "",
  formatDate = (deadline) => formatDisplayDate(deadline),
  className,
}: Readonly<DeadlineLabelProps>) {
  if (entry.deadline === null) {
    return null;
  }
  const urgent = isDeadlineUrgent({
    status: entry.status,
    deadline: entry.deadline,
    today,
  });

  if (urgent) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-destructive",
          className,
        )}
      >
        <AlertTriangle aria-hidden="true" className="size-3 shrink-0" />
        <span>
          {prefix}
          {formatDate(entry.deadline, today)}
        </span>
      </span>
    );
  }

  return (
    <span className={cn("shrink-0 whitespace-nowrap text-muted-foreground", className)}>
      {prefix}
      {formatDate(entry.deadline, today)}
    </span>
  );
}
