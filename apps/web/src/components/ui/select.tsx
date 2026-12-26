import type { ComponentProps } from "react";
import { cn } from "@/core/ui/cn";

export interface SelectProps extends ComponentProps<"select"> {}

export function Select({ className, ...props }: Readonly<SelectProps>) {
  return (
    <select
      className={cn(
        "h-9 w-full max-w-full rounded-md border border-input bg-background px-2.5 text-base md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
