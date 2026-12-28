import { X } from "lucide-react";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import { QuickCapture } from "./quick-capture";
import type { ViewFilterSearch } from "./view-search";

export interface CaptureDialogProps {
  open: boolean;
  /** Pre-filled Date (`YYYY-MM-DD` or `YYYY-MM`), or `null` for Inbox. */
  defaultDate?: string | null;
  /** The view's active filter; leave out to capture without it. */
  filter?: Readonly<ViewFilterSearch>;
  /** Names the dialog when it captures somewhere other than Inbox. */
  heading?: string;
  onClose: () => void;
}

export function CaptureDialog({
  open,
  defaultDate = null,
  filter,
  heading,
  onClose,
}: Readonly<CaptureDialogProps>) {
  return (
    <ModalOverlay
      open={open}
      onClose={onClose}
      ariaLabel={heading ?? "Capture entry"}
      backdropClassName="items-end justify-center md:items-start md:pt-[18vh]"
      panelClassName="w-full rounded-t-2xl surface-sheet p-4 pb-safe-8 shadow-xl md:w-[30rem] md:rounded-xl md:pb-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-extrabold">{heading ?? "Capture to Inbox"}</h2>
        <button
          type="button"
          aria-label="Close capture dialog"
          onClick={onClose}
          className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
      <QuickCapture
        defaultDate={defaultDate}
        filter={filter}
        placeholder="What is on your mind?"
        autoFocus
        onCreated={onClose}
      />
    </ModalOverlay>
  );
}
