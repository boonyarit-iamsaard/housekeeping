import { RotateCcw, X } from "lucide-react";
import type { ReactNode } from "react";
import { useLayoutEffect, useRef } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/core/api/generated/types.gen";
import { getLocalToday } from "./dates";
import { QuickDatePopover } from "./quick-date-popover";
import { STATUS_ACTIONS, STATUS_DISPLAY } from "./status-display";
import type { BulkEntryPatch } from "./use-bulk-entry-change";

export interface BulkActionsProps {
  selected: readonly Entry[];
  isFull: boolean;
  isPending: boolean;
  error: string | null;
  onApply: (patch: Readonly<BulkEntryPatch>) => Promise<void>;
  onRetry: () => Promise<void>;
  onClear: () => void;
  /** The checkbox for every row, where no table header can hold it. */
  selectAll?: ReactNode;
}

/** Floats at the bottom of the window only while at least one Entry is selected. */
export function BulkActions({
  selected,
  isFull,
  isPending,
  error,
  onApply,
  onRetry,
  onClear,
  selectAll,
}: Readonly<BulkActionsProps>) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLFieldSetElement>(null);
  const hadFocusRef = useRef(false);
  const hasSelection = selected.length > 0;
  const limitNote = isFull ? ", the most you can change at once" : "";

  useLayoutEffect(() => {
    if (!hasSelection) {
      if (hadFocusRef.current) {
        hadFocusRef.current = false;
        anchorRef.current?.focus({ preventScroll: true });
      }
      return;
    }

    const bar = barRef.current;
    if (bar === null) {
      return;
    }

    const root = document.documentElement;
    function updateOffset() {
      const currentBar = barRef.current;
      if (currentBar === null) {
        return;
      }
      const height = currentBar.getBoundingClientRect().height;
      // Bar height plus a 12px gap so the undo message stacks cleanly above it.
      root.style.setProperty("--bulk-bar-offset", `${Math.ceil(height + 12)}px`);
    }
    updateOffset();
    const observer = new ResizeObserver(updateOffset);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--bulk-bar-offset");
    };
  }, [hasSelection]);

  // The used control is disabled or removed, so keyboard focus waits on the bar itself.
  function keepFocus() {
    hadFocusRef.current = true;
    barRef.current?.focus({ preventScroll: true });
  }

  function apply(patch: Readonly<BulkEntryPatch>) {
    keepFocus();
    return onApply(patch);
  }

  return (
    <div ref={anchorRef} tabIndex={-1} className="outline-none">
      {hasSelection ? (
        <div className="pointer-events-none fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-20 flex justify-center px-6 md:left-(--sidebar-width,13rem) md:transition-[left] md:duration-200 md:ease-out">
          <fieldset
            ref={barRef}
            aria-label="Bulk actions"
            aria-busy={isPending}
            tabIndex={-1}
            onFocusCapture={() => {
              hadFocusRef.current = true;
            }}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                hadFocusRef.current = false;
              }
            }}
            className="@container pointer-events-auto sheet-enter w-fit max-w-full min-w-0 rounded-xl border surface-sheet px-3 py-2 shadow-lg outline-none"
          >
            <div className="flex min-h-8 flex-wrap items-center gap-1">
              {selectAll === undefined ? null : (
                <label className="-my-2 -ml-1 flex h-10 items-center pr-2 pl-2">{selectAll}</label>
              )}
              <p aria-live="polite" aria-atomic="true" className="mr-1 text-sm font-medium">
                {`${selected.length} selected${limitNote}`}
              </p>

              {STATUS_ACTIONS.map((status) => {
                const { label, icon: StatusIcon } = STATUS_DISPLAY[status];
                return (
                  // Icons need a 600px bar: with a three-digit count they wrap a narrower one.
                  <Button
                    key={status}
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 px-2"
                    disabled={isPending}
                    onClick={() => apply({ status })}
                  >
                    {StatusIcon === null ? null : (
                      <StatusIcon className="size-3.5 @max-[37.5rem]:hidden" />
                    )}
                    {label}
                  </Button>
                );
              })}
              <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
              <QuickDatePopover
                variant="bulk"
                entryTitle="selected entries"
                date={null}
                time={null}
                today={getLocalToday()}
                disabled={isPending}
                onApply={apply}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Clear selection"
                title="Clear selection"
                className="ml-auto px-2 text-muted-foreground"
                disabled={isPending}
                onClick={() => {
                  hadFocusRef.current = false;
                  anchorRef.current?.focus({ preventScroll: true });
                  onClear();
                }}
              >
                <X className="size-4" />
              </Button>
            </div>

            {error !== null ? (
              <Alert className="mt-2 flex items-center justify-between gap-3">
                <span className="min-w-0 break-words">{error}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0 text-foreground"
                  onClick={() => {
                    keepFocus();
                    void onRetry();
                  }}
                >
                  <RotateCcw className="size-3.5" />
                  Retry
                </Button>
              </Alert>
            ) : null}
          </fieldset>
        </div>
      ) : null}
    </div>
  );
}
