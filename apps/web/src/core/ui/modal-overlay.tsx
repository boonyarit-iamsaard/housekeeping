import type { ReactNode } from "react";
import { useLayoutEffect, useRef } from "react";
import { cn } from "./cn";
import { useEscapeLayer } from "./escape-stack";
import { ModalContainerContext } from "./modal-container";

interface ModalDialogProps {
  onClose: () => void;
  ariaLabel: string;
  backdropClassName?: string;
  panelClassName?: string;
  children: ReactNode;
}

export interface ModalOverlayProps extends ModalDialogProps {
  open: boolean;
}

/**
 * In-house modal overlay handling backdrop clicks and stacked Escape dismissal.
 * The native dialog element keeps focus inside and returns it on close.
 */
export function ModalOverlay({ open, ...props }: Readonly<ModalOverlayProps>) {
  useEscapeLayer(open, props.onClose);

  return open ? <ModalDialog {...props} /> : null;
}

function ModalDialog({
  onClose,
  ariaLabel,
  backdropClassName,
  panelClassName,
  children,
}: Readonly<ModalDialogProps>) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // Closing before React removes the element is what returns focus to the opener.
    return () => dialog?.close();
  }, []);

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the backdrop click is a shortcut; Escape closes too
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className={cn(
        "fixed inset-0 size-full max-h-none max-w-none overscroll-contain bg-scrim px-safe pt-safe-0 text-foreground backdrop:bg-transparent open:flex",
        backdropClassName,
      )}
    >
      <ModalContainerContext value={dialogRef}>
        <div className={cn("sheet-enter", panelClassName)}>{children}</div>
      </ModalContainerContext>
    </dialog>
  );
}
