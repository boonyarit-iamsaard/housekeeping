import type { ReactNode } from "react";
import { Folder } from "@/components/ui/folder";
import { cn } from "@/core/ui/cn";

export interface AuthFolderProps {
  title: string;
  description: string;
  /** Where the tab stands. */
  side: "left" | "right";
  color?: string;
  children: ReactNode;
}

/** The one folder of a signed-out page; its tab is the page heading. */
export function AuthFolder({
  title,
  description,
  side,
  color = "bg-folder-planned",
  children,
}: Readonly<AuthFolderProps>) {
  return (
    <Folder
      heading="h1"
      tab={title}
      color={color}
      tabClassName={cn(
        "min-w-1/2 text-base font-extrabold md:min-w-1/2",
        side === "right" && "ml-auto",
      )}
      frameClassName={side === "left" ? "rounded-tl-none" : "rounded-tr-none"}
    >
      <div className="surface-sheet rounded-md px-5 pt-6 pb-5">
        <p className="mb-4 text-sm text-muted-foreground">{description}</p>
        {children}
      </div>
    </Folder>
  );
}
