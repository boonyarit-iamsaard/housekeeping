import type { ReactNode } from "react";
import { cn } from "./cn";
import { useEscapeLayer } from "./escape-stack";

export interface ModalOverlayProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  backdropClassName?: string;
  panelClassName?: string;
  children: ReactNode;
}

/**
 * In-house modal overlay handling backdrop clicks, stacked Escape dismissal,
 * and dialog ARIA semantics without third-party overlay dependencies.
 */
export function ModalOverlay({
  open,
  onClose,
  ariaLabel,
  backdropClassName,
  panelClassName,
  children,
}: Readonly<ModalOverlayProps>) {
  useEscapeLayer(open, onClose);

  if (!open) {
    return null;
  }

  return (
    <div
      className={cn("fixed inset-0 z-50 flex bg-black/40", backdropClassName)}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={panelClassName}>{children}</div>
    </div>
  );
}
