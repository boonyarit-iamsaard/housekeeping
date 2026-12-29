import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { getApiErrorMessage } from "@/core/api/http";
import { useBatchUpdateEntriesMutation } from "./queries";
import type { EntryRowPatch } from "./use-entry-row-patch";
import { useUndo } from "./use-undo";

export type BulkEntryPatch = Pick<EntryRowPatch, "status" | "date">;

export interface BulkEntryChangeInput {
  /** The view the selection belongs to. */
  scope: string;
  selected: readonly Entry[];
  onChanged: () => void;
}

/** Changes every selected Entry or none of them, with one Undo for the whole change. */
export function useBulkEntryChange({ scope, selected, onChanged }: Readonly<BulkEntryChangeInput>) {
  const batchMutation = useBatchUpdateEntriesMutation();
  const { showEntryUndo } = useUndo();
  const [failure, setFailure] = useState<{ patch: BulkEntryPatch; message: string } | null>(null);
  const [failureScope, setFailureScope] = useState(scope);
  if (failureScope !== scope) {
    setFailureScope(scope);
    setFailure(null);
  }

  async function apply(patch: Readonly<BulkEntryPatch>) {
    setFailure(null);
    try {
      const { items } = await batchMutation.mutateAsync({
        items: selected.map(({ id }) => ({ ...patch, id })),
      });
      const updatedById = new Map(items.map((item) => [item.id, item]));
      showEntryUndo(
        ...selected.map((entry) => ({ entry, next: updatedById.get(entry.id) ?? entry })),
      );
      onChanged();
    } catch (error: unknown) {
      setFailure({
        patch,
        message: getApiErrorMessage(
          error,
          "Could not change the selected entries. Please try again.",
        ),
      });
    }
  }

  async function retry() {
    if (failure !== null) {
      await apply(failure.patch);
    }
  }

  return {
    apply,
    retry,
    isPending: batchMutation.isPending,
    error: failure?.message ?? null,
    dismissError: () => setFailure(null),
  };
}
