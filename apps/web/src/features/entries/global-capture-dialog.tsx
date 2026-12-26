import { X } from "lucide-react";
import { useEffect } from "react";
import { QuickCapture } from "./quick-capture";

export interface GlobalCaptureDialogProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalCaptureDialog({ open, onClose }: Readonly<GlobalCaptureDialogProps>) {
  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Capture entry"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-t-xl border border-border bg-card p-4 shadow-lg sm:rounded-xl">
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
      </div>
    </div>
  );
}
