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
      backdropClassName="items-end justify-center md:items-start md:pt-[18vh]"
      panelClassName="w-full rounded-t-2xl bg-background p-4 pb-[calc(2rem+env(safe-area-inset-bottom))] shadow-xl md:w-[30rem] md:rounded-xl md:pb-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Capture to Inbox</h2>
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
        defaultDate={null}
        placeholder="What is on your mind?"
        autoFocus
        onCreated={onClose}
      />
    </ModalOverlay>
  );
}
