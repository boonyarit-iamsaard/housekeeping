import { cn } from "@/core/ui/cn";

export interface PageIntroProps {
  children: string;
  className?: string;
}

/** Shared subtitle style and inset for every screen that introduces itself. */
export function PageIntro({ children, className }: Readonly<PageIntroProps>) {
  return (
    <p className={cn("text-sm leading-5 text-muted-foreground max-md:px-1", className)}>
      {children}
    </p>
  );
}
