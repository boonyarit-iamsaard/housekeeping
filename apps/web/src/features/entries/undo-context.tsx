import { RotateCcw, X } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useBatchUpdateEntriesMutation } from "./queries";
import type { EntryUndoPair, UndoAction } from "./undo-model";
import { createEntryUndoAction } from "./undo-model";
import { UndoContext } from "./use-undo";

const UNDO_TIMEOUT_MS = 8000;

export interface UndoProviderProps {
  children: ReactNode;
}

export function UndoProvider({ children }: Readonly<UndoProviderProps>) {
  const [action, setAction] = useState<UndoAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const batchMutation = useBatchUpdateEntriesMutation();

  const dismissUndo = useCallback(() => {
    setAction(null);
    setErrorMessage(null);
    setHovered(false);
    setFocused(false);
  }, []);

  const showUndo = useCallback((nextAction: Readonly<UndoAction>) => {
    setAction({ ...nextAction, items: [...nextAction.items] });
    setErrorMessage(null);
    setHovered(false);
    setFocused(false);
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

  const undo = useMemo(
    () => ({ showUndo, showEntryUndo, clearUndoForEntry }),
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
      setErrorMessage(error instanceof Error ? error.message : "Could not undo change.");
    }
  }

  return (
    <UndoContext.Provider value={undo}>
      {children}

      <div className="pointer-events-none fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-20 z-50 md:bottom-[calc(1.5rem+env(safe-area-inset-bottom)+var(--bulk-bar-offset,0px))] md:left-52 md:right-0 md:flex md:justify-center md:px-6 xl:right-[var(--detail-panel-offset,0px)]">
        {action !== null ? (
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- hover and focus only pause the timer
          <div
            key={action.id}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- it holds buttons, which <output> does not allow for
            role="status"
            aria-live="polite"
            aria-atomic="true"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocusCapture={() => setFocused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setFocused(false);
              }
            }}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-lg border surface-sheet px-4 py-2.5 text-sm shadow-lg md:w-full md:max-w-md"
          >
            <p className="min-w-0 flex-1 truncate">
              {errorMessage !== null ? `Could not undo: ${errorMessage}` : action.message}
            </p>

            <div className="flex shrink-0 items-center gap-1">
              {errorMessage !== null ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={batchMutation.isPending}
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
                  onClick={handleExecuteUndo}
                >
                  <RotateCcw className="size-3.5" />
                  Undo
                </Button>
              )}

              <button
                type="button"
                aria-label="Dismiss"
                onClick={dismissUndo}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </UndoContext.Provider>
  );
}
