import { Button as BaseButton } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/core/ui/cn";
import { buttonVariants } from "./button-variants";

export interface ButtonProps
  extends ComponentProps<typeof BaseButton>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: Readonly<ButtonProps>) {
  return <BaseButton className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
