import type { Entry } from "@/core/api/generated/types.gen";
import { useBulkEntryChange } from "./use-bulk-entry-change";
import { useEntrySelection } from "./use-entry-selection";

/** The selected rows of a view and the one change that applies to them all. */
export function useBulkSelection(entries: readonly Entry[]) {
  const { scope, selected, isFull, toggle, toggleAll, clear } = useEntrySelection(entries);
  const { apply, retry, isPending, error, dismissError } = useBulkEntryChange({
    scope,
    selected,
    onChanged: clear,
  });
  const selectedIds = new Set(selected.map((entry) => entry.id));

  return {
    selectedIds,
    isCheckDisabled: (id: string) => isPending || (isFull && !selectedIds.has(id)),
    toggle: (entry: Readonly<Entry>) => {
      dismissError();
      toggle(entry);
    },
    selectAll: {
      checked: selected.length === entries.length,
      indeterminate: selected.length > 0 && selected.length < entries.length,
      disabled: isPending,
      onChange: () => {
        dismissError();
        toggleAll();
      },
    },
    bulkActions: {
      selected,
      isFull,
      isPending,
      error,
      onApply: apply,
      onRetry: retry,
      onClear: () => {
        dismissError();
        clear();
      },
    },
  };
}
