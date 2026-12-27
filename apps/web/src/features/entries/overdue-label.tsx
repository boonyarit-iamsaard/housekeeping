import type { Entry } from "@/core/api/generated/types.gen";

export interface OverdueLabelProps {
  entry: Pick<Entry, "isStale" | "daysOverdue">;
}

export function OverdueLabel({ entry }: Readonly<OverdueLabelProps>) {
  if (entry.isStale) {
    return <span className="font-medium text-destructive">Stale ({entry.daysOverdue}d)</span>;
  }
  if (entry.daysOverdue !== null && entry.daysOverdue > 0) {
    return <span className="font-medium text-foreground">{entry.daysOverdue}d overdue</span>;
  }
  return null;
}
