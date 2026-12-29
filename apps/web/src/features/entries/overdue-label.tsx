import type { Entry } from "@/core/api/generated/types.gen";

export interface OverdueLabelProps {
  entry: Pick<Entry, "isStale" | "daysOverdue">;
}

export function OverdueLabel({ entry }: Readonly<OverdueLabelProps>) {
  if (entry.isStale) {
    return (
      <span className="mt-0.5 inline-block whitespace-nowrap rounded-full bg-folder-overdue px-1.5 py-0.5 text-xs font-bold leading-none text-folder-foreground">
        Stale ({entry.daysOverdue}d)
      </span>
    );
  }
  if (entry.daysOverdue !== null && entry.daysOverdue > 0) {
    return <span className="font-medium text-foreground">{entry.daysOverdue}d overdue</span>;
  }
  return null;
}
