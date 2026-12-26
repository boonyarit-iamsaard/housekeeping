import { X } from "lucide-react";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import { QuickCapture } from "./quick-capture";

export interface GlobalCaptureDialogProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalCaptureDialog({ open, onClose }: Readonly<GlobalCaptureDialogProps>) {
  return (
    <ModalOverlay
      open={open}
      onClose={onClose}
      ariaLabel="Capture entry"
      backdropClassName="items-end justify-center p-0 sm:items-center sm:p-4"
      panelClassName="w-full max-w-lg rounded-t-xl border border-border bg-card p-4 shadow-lg sm:rounded-xl"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Capture to Inbox</h2>
        <button
          type="button"
          aria-label="Close capture dialog"
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
      <QuickCapture
        defaultDate={null}
        placeholder="What is on your mind?"
        autoFocus
        onCreated={onClose}
      />
    </ModalOverlay>
  );
}
