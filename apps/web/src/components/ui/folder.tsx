import type { ReactNode } from "react";
import { cn } from "@/core/ui/cn";

export interface FolderProps {
  /** What the tab says. */
  tab: ReactNode;
  heading?: "h1" | "h2";
  /** Fills the tab and the frame. */
  color: string;
  tabClassName?: string;
  /** Squares the frame's corner where the tab ends flush. */
  frameClassName?: string;
  /** One sheet. */
  children: ReactNode;
}

/** A tab on a colored frame around one sheet. */
export function Folder({
  tab,
  heading: Heading = "h2",
  color,
  tabClassName,
  frameClassName,
  children,
}: Readonly<FolderProps>) {
  return (
    <section>
      <Heading
        className={cn(
          "flex w-fit min-w-1/3 items-center justify-between gap-2 whitespace-nowrap rounded-t-lg px-3.5 pt-1 pb-0.5 text-sm font-bold text-folder-foreground md:min-w-1/4",
          color,
          tabClassName,
        )}
      >
        {tab}
      </Heading>
      <div className={cn("rounded-xl p-1.25", color, frameClassName)}>{children}</div>
    </section>
  );
}
