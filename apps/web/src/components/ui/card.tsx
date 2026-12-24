import type { ComponentProps } from "react";
import { cn } from "@/core/ui/cn";

export interface CardProps extends ComponentProps<"div"> {}

export function Card({ className, ...props }: Readonly<CardProps>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card text-card-foreground shadow-sm",
        className,
      )}
      {...props}
    />
  );
}

export interface CardHeaderProps extends ComponentProps<"div"> {}

export function CardHeader({ className, ...props }: Readonly<CardHeaderProps>) {
  return <div className={cn("flex flex-col gap-1.5 p-6", className)} {...props} />;
}

export interface CardTitleProps extends ComponentProps<"h1"> {}

export function CardTitle({ className, ...props }: Readonly<CardTitleProps>) {
  return (
    <h1 className={cn("text-xl font-semibold tracking-tight", className)} {...props}>
      {props.children}
    </h1>
  );
}

export interface CardDescriptionProps extends ComponentProps<"p"> {}

export function CardDescription({ className, ...props }: Readonly<CardDescriptionProps>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export interface CardContentProps extends ComponentProps<"div"> {}

export function CardContent({ className, ...props }: Readonly<CardContentProps>) {
  return <div className={cn("p-6 pt-0", className)} {...props} />;
}
