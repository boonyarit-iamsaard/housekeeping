import { Input as BaseInput } from "@base-ui/react/input";
import type { ComponentProps } from "react";
import { cn } from "@/core/ui/cn";

export interface InputProps extends ComponentProps<typeof BaseInput> {}

export function Input({ className, type = "text", ...props }: Readonly<InputProps>) {
  return (
    <BaseInput
      type={type}
      className={cn(
        "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
