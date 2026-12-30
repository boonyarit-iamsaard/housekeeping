import { AlertCircle, RotateCcw, X } from "lucide-react";
import type { ReactNode } from "react";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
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

interface UndoAnnouncement {
  statusText: string;
  alertText: string;
}

const UndoAnnouncementContext = createContext<UndoAnnouncement>({
  statusText: "",
  alertText: "",
});

function UndoLiveRegions({ active }: Readonly<{ active: boolean }>) {
  const { statusText, alertText } = use(UndoAnnouncementContext);

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {active ? statusText : ""}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {active ? alertText : ""}
      </div>
    </>
  );
}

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

  const announcement = useMemo<UndoAnnouncement>(() => {
    if (action === null) {
      return { statusText: "", alertText: "" };
    }
    if (errorMessage !== null) {
      return { statusText: "", alertText: errorMessage };
    }
    const statusText =
      action.outcome === undefined ? action.message : `${action.message} ${action.outcome}`;
    return { statusText, alertText: "" };
  }, [action, errorMessage]);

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
        aria-live="off"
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
          <Button
            type="button"
            size="sm"
            variant={errorMessage !== null ? "outline" : "secondary"}
            disabled={batchMutation.isPending}
            focusableWhenDisabled
            className={cn("h-11 md:h-8", errorMessage !== null && "text-foreground")}
            onClick={handleExecuteUndo}
          >
            <RotateCcw className="size-3.5" />
            {errorMessage !== null ? "Retry" : "Undo"}
          </Button>
          {slot === null ? dismissButton : null}
        </div>
      </div>
    ) : null;

  return (
    <UndoContext.Provider value={undo}>
      <UndoAnnouncementContext.Provider value={announcement}>
        {children}
        {slot !== null ? createPortal(message, slot) : null}

        <UndoLiveRegions active={slot === null} />

        <div className="pointer-events-none fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-20 z-50 md:bottom-[calc(1.5rem+env(safe-area-inset-bottom)+var(--bulk-bar-offset,0px))] md:left-(--sidebar-width,13rem) md:right-0 md:flex md:justify-center md:px-6 md:transition-[left] md:duration-200 md:ease-out">
          {slot === null ? message : null}
        </div>
      </UndoAnnouncementContext.Provider>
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

  return inModal ? (
    <>
      <div ref={setSlot} data-undo-slot="" className={cn("empty:hidden", className)} />
      <UndoLiveRegions active />
    </>
  ) : null;
}
