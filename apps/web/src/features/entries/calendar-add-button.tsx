import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/core/ui/cn";
import { formatAddToDateLabel } from "./dates";

export interface CalendarAddButtonProps {
  /** The day (`YYYY-MM-DD`) or month (`YYYY-MM`) the new Entry gets as its Date. */
  date: string;
  className?: string;
  onAdd: (date: string) => void;
}

export function CalendarAddButton({ date, className, onAdd }: Readonly<CalendarAddButtonProps>) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={formatAddToDateLabel(date)}
      onClick={() => onAdd(date)}
      className={cn("size-7 shrink-0 p-0 text-muted-foreground", className)}
    >
      <Plus className="size-4" />
    </Button>
  );
}
