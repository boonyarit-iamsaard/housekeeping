import type { ComponentProps } from "react";
import { cn } from "@/core/ui/cn";

export interface AlertProps extends ComponentProps<"div"> {}

export function Alert({ className, ...props }: Readonly<AlertProps>) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-md border border-destructive/35 bg-destructive/10 px-3 py-2 text-sm text-destructive",
        className,
      )}
      {...props}
    />
  );
}
