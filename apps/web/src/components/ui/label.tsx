import type { ComponentProps } from "react";
import { cn } from "@/core/ui/cn";

export interface LabelProps extends ComponentProps<"label"> {}

export function Label({ className, htmlFor, ...props }: Readonly<LabelProps>) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("text-sm font-medium leading-none text-foreground", className)}
      {...props}
    />
  );
}
