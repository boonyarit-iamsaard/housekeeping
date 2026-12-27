import { useSearch } from "@tanstack/react-router";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";

/** The API's limit on one batch change. */
export const MAX_SELECTED_ENTRIES = 500;

const NONE_SELECTED: ReadonlySet<string> = new Set();

/** The selected rows of a table. A new filter, search or sort in the address clears them. */
export function useEntrySelection(entries: readonly Entry[]) {
  const scope = useSearch({
    strict: false,
    select: ({ entry: _openEntry, ...viewSearch }) => JSON.stringify(viewSearch),
  });
  const [selection, setSelection] = useState({ scope, ids: NONE_SELECTED });
  if (selection.scope !== scope) {
    setSelection({ scope, ids: NONE_SELECTED });
  }

  // Only loaded rows count, so a row that left the view is never changed unseen.
  const selected =
    selection.scope === scope ? entries.filter((entry) => selection.ids.has(entry.id)) : [];
  const isFull = selected.length >= MAX_SELECTED_ENTRIES;

  function select(next: readonly Entry[]) {
    const ids = new Set(next.slice(0, MAX_SELECTED_ENTRIES).map((entry) => entry.id));
    setSelection({ scope, ids });
  }

  function toggle(entry: Readonly<Entry>) {
    select(
      selected.some((other) => other.id === entry.id)
        ? selected.filter((other) => other.id !== entry.id)
        : [...selected, entry],
    );
  }

  function toggleAll() {
    if (isFull || selected.length === entries.length) {
      clear();
      return;
    }
    const others = entries.filter((entry) => !selection.ids.has(entry.id));
    select([...selected, ...others]);
  }

  function clear() {
    setSelection({ scope, ids: NONE_SELECTED });
  }

  return { scope, selected, isFull, toggle, toggleAll, clear };
}
