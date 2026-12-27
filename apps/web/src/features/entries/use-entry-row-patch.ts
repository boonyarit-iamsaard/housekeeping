import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";
import { useUpdateEntryMutation } from "./queries";
import { useUndo } from "./use-undo";

export interface EntryRowPatch {
  status?: EntryStatus;
  date?: string | null;
  time?: string | null;
}

/** The one-click changes a row offers. Each one shows an Undo. */
export function useEntryRowPatch(entry: Readonly<Entry>) {
  const updateMutation = useUpdateEntryMutation();
  const { showEntryUndo } = useUndo();

  async function applyRowPatch(patch: Readonly<EntryRowPatch>) {
    const updated = await updateMutation.mutateAsync({
      id: entry.id,
      body: patch,
    });
    showEntryUndo({ entry, next: updated });
  }

  return { applyRowPatch, isPending: updateMutation.isPending };
}
