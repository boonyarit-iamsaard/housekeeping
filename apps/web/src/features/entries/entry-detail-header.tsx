import { X } from "lucide-react";
import type { ReactNode } from "react";
import { UndoSlot } from "./undo-context";

export interface EntryDetailHeaderProps {
  /** Stays while the undo message shows. */
  heading?: ReactNode;
  onClose: () => void;
  /** Gives its place to the undo message while that shows. */
  children: ReactNode;
}

export function EntryDetailHeader({
  heading,
  onClose,
  children,
}: Readonly<EntryDetailHeaderProps>) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3 md:px-5 md:pt-4">
      {/* Close stays first in DOM for dialog initial focus, rendered on right */}
      <button
        type="button"
        aria-label="Close entry details"
        onClick={onClose}
        className="order-last -mr-1.5 flex size-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:size-8"
      >
        <X className="size-4" />
      </button>

      {heading}

      {/* The margin absorbs the message's extra height, so the fields below do not move. */}
      <UndoSlot className="peer -my-1.75 min-w-0 flex-1 md:-my-1.25" />
      <div className="min-w-0 peer-not-empty:hidden">{children}</div>
    </div>
  );
}
