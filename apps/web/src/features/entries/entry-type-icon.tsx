import { Calendar, FileText } from "lucide-react";
import type { EntryType } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";

export interface EntryTypeIconProps {
  type: EntryType;
  className?: string;
}

/** Marks an Event or a Note; a Task has no icon. */
export function EntryTypeIcon({ type, className }: Readonly<EntryTypeIconProps>) {
  if (type === "event") {
    return <Calendar className={cn("shrink-0 text-primary", className)} aria-label="Event" />;
  }
  if (type === "note") {
    return (
      <FileText className={cn("shrink-0 text-muted-foreground", className)} aria-label="Note" />
    );
  }
  return null;
}
