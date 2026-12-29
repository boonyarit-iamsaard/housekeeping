import { RotateCcw, X } from "lucide-react";
import type { ReactNode } from "react";
import { useRef } from "react";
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

/** Stays in place with nothing selected, so that the first selection does not move the rows. */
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
  const barRef = useRef<HTMLFieldSetElement>(null);
  const hasSelection = selected.length > 0;
  const limitNote = isFull ? ", the most you can change at once" : "";

  // The used control is disabled or removed, so keyboard focus waits on the bar itself.
  function keepFocus() {
    barRef.current?.focus({ preventScroll: true });
  }

  function apply(patch: Readonly<BulkEntryPatch>) {
    keepFocus();
    return onApply(patch);
  }

  return (
    <fieldset
      ref={barRef}
      aria-label="Bulk actions"
      aria-busy={isPending}
      tabIndex={-1}
      // Above the rows' controls, below the page header.
      className="@container sticky min-w-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-15 border-b bg-background px-6 py-2 outline-none"
    >
      <div className="flex min-h-8 flex-wrap items-center gap-1">
        {selectAll === undefined ? null : (
          <label className="-my-2 -ml-6 flex h-12 items-center pr-2 pl-6">{selectAll}</label>
        )}
        <p
          aria-live="polite"
          aria-atomic="true"
          className={hasSelection ? "mr-1 text-sm font-medium" : "text-xs text-muted-foreground"}
        >
          {hasSelection
            ? `${selected.length} selected${limitNote}`
            : "Select entries to change them together."}
        </p>

        {hasSelection ? (
          <>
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
                keepFocus();
                onClear();
              }}
            >
              <X className="size-4" />
            </Button>
          </>
        ) : null}
      </div>

      {error !== null ? (
        <Alert className="mt-2 flex items-center justify-between gap-3">
          <span className="min-w-0 break-words">{error}</span>
          {hasSelection ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-foreground"
              onClick={() => {
                keepFocus();
                void onRetry();
              }}
            >
              <RotateCcw className="size-3.5" />
              Retry
            </Button>
          ) : null}
        </Alert>
      ) : null}
    </fieldset>
  );
}
