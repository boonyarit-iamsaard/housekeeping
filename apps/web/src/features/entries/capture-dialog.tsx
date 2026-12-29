import { X } from "lucide-react";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import type { QuickCaptureStatus } from "./quick-capture";
import { QuickCapture } from "./quick-capture";
import type { ViewFilterSearch } from "./view-search";

export interface CaptureDialogProps {
  open: boolean;
  /** Pre-filled Date (`YYYY-MM-DD` or `YYYY-MM`), or `null` for Inbox. */
  defaultDate?: string | null;
  /** Pre-filled Status (`waiting` or `someday`), defaulting to `open`. */
  defaultStatus?: QuickCaptureStatus;
  /** The view's active filter; leave out to capture without it. */
  filter?: Readonly<ViewFilterSearch>;
  /** Names the dialog when it captures somewhere other than Inbox. */
  heading?: string;
  onClose: () => void;
}

export function CaptureDialog({
  open,
  defaultDate = null,
  defaultStatus = "open",
  filter,
  heading,
  onClose,
}: Readonly<CaptureDialogProps>) {
  const title = heading ?? "Add to Inbox";

  return (
    <ModalOverlay
      open={open}
      onClose={onClose}
      ariaLabel={title}
      backdropClassName="items-end justify-center md:items-start md:pt-[18vh]"
      panelClassName="w-full rounded-t-2xl surface-sheet px-4 pt-2.5 pb-safe-8 shadow-xl md:w-[30rem] md:rounded-xl md:p-5 md:pb-5"
    >
      <div aria-hidden="true" className="mx-auto mb-3 h-1 w-9 rounded-full bg-muted md:hidden" />
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
        <button
          type="button"
          aria-label="Close capture dialog"
          onClick={onClose}
          className="flex size-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:size-8"
        >
          <X className="size-4" />
        </button>
      </div>
      <QuickCapture
        defaultDate={defaultDate}
        defaultStatus={defaultStatus}
        filter={filter}
        placeholder="What is on your mind?"
        autoFocus
        onCreated={onClose}
      />
    </ModalOverlay>
  );
}
