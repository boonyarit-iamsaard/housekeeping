import { AlertCircle, RotateCcw, X } from "lucide-react";
import type { ReactNode } from "react";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/core/api/http";
import { cn } from "@/core/ui/cn";
import { ModalContainerContext } from "@/core/ui/modal-container";
import { useBatchUpdateEntriesMutation } from "./queries";
import type { EntryUndoPair, UndoAction } from "./undo-model";
import { createEntryUndoAction } from "./undo-model";
import { UndoContext, useUndo } from "./use-undo";

const UNDO_TIMEOUT_MS = 8000;

export interface UndoProviderProps {
  children: ReactNode;
}

export function UndoProvider({ children }: Readonly<UndoProviderProps>) {
  const [action, setAction] = useState<UndoAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const batchMutation = useBatchUpdateEntriesMutation();

  const dismissUndo = useCallback(() => {
    setAction(null);
    setErrorMessage(null);
  }, []);

  const showUndo = useCallback((nextAction: Readonly<UndoAction>) => {
    setAction({ ...nextAction, items: [...nextAction.items] });
    setErrorMessage(null);
  }, []);

  const showEntryUndo = useCallback(
    (...pairs: readonly Readonly<EntryUndoPair>[]) => {
      const nextAction = createEntryUndoAction(...pairs);
      if (nextAction !== null) {
        showUndo(nextAction);
      }
    },
    [showUndo],
  );

  const clearUndoForEntry = useCallback((entryId: string) => {
    setAction((current) => {
      if (current === null) {
        return null;
      }
      if (current.items.some((item) => item.id === entryId)) {
        setErrorMessage(null);
        return null;
      }
      return current;
    });
  }, []);

  // A removed element fires no blur or mouseleave, so without this a message that moves while
  // focused or hovered would never time out.
  const resumeTimerOnRemoval = useCallback(
    () => () => {
      setHovered(false);
      setFocused(false);
    },
    [],
  );

  const undo = useMemo(
    () => ({ showUndo, showEntryUndo, clearUndoForEntry, setSlot }),
    [showUndo, showEntryUndo, clearUndoForEntry],
  );

  useEffect(() => {
    if (action === null || hovered || focused || batchMutation.isPending || errorMessage !== null) {
      return;
    }
    const timer = window.setTimeout(() => {
      dismissUndo();
    }, UNDO_TIMEOUT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [action, hovered, focused, batchMutation.isPending, errorMessage, dismissUndo]);

  async function handleExecuteUndo() {
    if (action === null) {
      return;
    }
    setErrorMessage(null);
    try {
      await batchMutation.mutateAsync({
        items: action.items.map((item) => ({
          id: item.id,
          status: item.status,
          date: item.date,
          time: item.time,
        })),
      });
      dismissUndo();
    } catch (error: unknown) {
      setErrorMessage(getApiErrorMessage(error, "Could not undo this change. Please try again."));
    }
  }

  const dismissButton = (
    <button
      type="button"
      aria-label="Dismiss"
      onClick={dismissUndo}
      className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground md:size-7"
    >
      <X className="size-4" />
    </button>
  );

  const message =
    action !== null ? (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- hover and focus only pause the timer
      <div
        key={action.id}
        ref={resumeTimerOnRemoval}
        role={errorMessage === null ? "status" : "alert"}
        aria-atomic="true"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setFocused(false);
          }
        }}
        className={cn(
          "pointer-events-auto flex items-center justify-between gap-3 rounded-lg border surface-sheet py-1 pl-4 pr-1 text-sm",
          slot === null && "shadow-lg md:w-full md:max-w-md md:py-2.5 md:pr-4",
          errorMessage !== null &&
            "border-destructive/35 bg-[color-mix(in_oklab,var(--destructive)_10%,var(--background))] pl-3 text-destructive",
        )}
      >
        {errorMessage === null ? (
          <p className="flex min-w-0 flex-1 flex-wrap gap-x-1 md:flex-nowrap">
            <span className="truncate">{action.message} </span>
            {action.outcome === undefined ? null : (
              <span className="shrink-0">{action.outcome}</span>
            )}
          </p>
        ) : (
          <p className="flex min-w-0 flex-1 items-start gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span className="text-pretty">{errorMessage}</span>
          </p>
        )}

        <div className="flex shrink-0 items-center gap-1">
          {/* Inside details, Undo keeps this X apart from the one that closes them. */}
          {slot === null ? null : dismissButton}
          {errorMessage !== null ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={batchMutation.isPending}
              focusableWhenDisabled
              className="h-11 text-foreground md:h-8"
              onClick={handleExecuteUndo}
            >
              <RotateCcw className="size-3.5" />
              Retry
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={batchMutation.isPending}
              focusableWhenDisabled
              className="h-11 md:h-8"
              onClick={handleExecuteUndo}
            >
              <RotateCcw className="size-3.5" />
              Undo
            </Button>
          )}
          {slot === null ? dismissButton : null}
        </div>
      </div>
    ) : null;

  return (
    <UndoContext.Provider value={undo}>
      {children}
      {slot !== null ? createPortal(message, slot) : null}

      <div className="pointer-events-none fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-20 z-50 md:bottom-[calc(1.5rem+env(safe-area-inset-bottom)+var(--bulk-bar-offset,0px))] md:left-52 md:right-0 md:flex md:justify-center md:px-6 xl:right-[var(--detail-panel-offset,0px)]">
        {slot === null ? message : null}
      </div>
    </UndoContext.Provider>
  );
}

export interface UndoSlotProps {
  className?: string;
}

/** Holds the undo message inside a modal dialog, which covers its usual place over the page. */
export function UndoSlot({ className }: Readonly<UndoSlotProps>) {
  const { setSlot } = useUndo();
  const inModal = use(ModalContainerContext) !== undefined;

  return inModal ? <div ref={setSlot} className={cn("empty:hidden", className)} /> : null;
}
