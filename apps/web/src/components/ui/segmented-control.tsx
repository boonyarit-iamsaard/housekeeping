import { cn } from "@/core/ui/cn";
import { Button } from "./button";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  /** Accessible name for the group of options. */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  fullWidth?: boolean;
  size?: "sm" | "default";
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  fullWidth = false,
  size = "default",
  className,
}: Readonly<SegmentedControlProps<T>>) {
  return (
    <fieldset
      aria-label={label}
      className={cn(
        "surface-sheet inline-flex min-w-0 flex-wrap items-center gap-0.5 rounded-md border p-0.5",
        fullWidth && "flex w-full",
        className,
      )}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Button
            key={option.value}
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={isSelected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-sm border font-bold",
              fullWidth && "flex-1",
              size === "sm"
                ? "min-h-10 px-2.5 hover-only:min-h-7"
                : "min-h-10 px-3 md:min-h-8 md:px-2.5",
              isSelected
                ? "tint border-primary/45 hover:bg-secondary hover:opacity-95 dark:hover:bg-selected"
                : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {option.label}
          </Button>
        );
      })}
    </fieldset>
  );
}
