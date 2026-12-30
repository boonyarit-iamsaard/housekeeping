import type { Entry } from "@/core/api/generated/types.gen";
import { formatLateness } from "./entry-details";

export interface OverdueLabelProps {
  entry: Pick<Entry, "isStale" | "daysOverdue">;
}

export function OverdueLabel({ entry }: Readonly<OverdueLabelProps>) {
  const lateness = formatLateness(entry);
  if (lateness === null) {
    return null;
  }
  if (lateness.isStale) {
    return (
      <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-folder-overdue px-1.5 py-0.5 text-xs font-bold leading-none text-folder-foreground">
        <span aria-hidden="true">{lateness.text}</span>
        <span className="sr-only">{lateness.accessibleText}</span>
      </span>
    );
  }
  return (
    <span className="shrink-0 whitespace-nowrap font-medium text-foreground">
      <span aria-hidden="true">{lateness.text}</span>
      <span className="sr-only">{lateness.accessibleText}</span>
    </span>
  );
}
