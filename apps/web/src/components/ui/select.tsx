import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/core/ui/cn";

export interface SelectProps extends ComponentProps<"select"> {
  selectClassName?: string;
}

/** `className` sizes the box; `selectClassName` styles the `<select>` inside it. */
export function Select({ className, selectClassName, ...props }: Readonly<SelectProps>) {
  return (
    <div className={cn("relative h-9 w-full max-w-full", className)}>
      <select
        className={cn(
          "h-full w-full appearance-none rounded-md surface-sheet border border-input pl-2.5 pr-8 text-base md:text-sm",
          selectClassName,
        )}
        {...props}
      />
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
