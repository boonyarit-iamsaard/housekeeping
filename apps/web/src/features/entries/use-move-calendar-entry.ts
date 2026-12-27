import { useMemo, useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { useUpdateEntryMutation } from "./queries";
import { useUndo } from "./use-undo";

/** Shows each move at once, and drops it again when the server refuses it. */
export function useMoveCalendarEntry(data: readonly Entry[] | undefined) {
  const updateMutation = useUpdateEntryMutation();
  const { showEntryUndo } = useUndo();
  const [pendingMoves, setPendingMoves] = useState<ReadonlyMap<string, string>>(new Map());
  const [moveError, setMoveError] = useState<string | null>(null);

  const entries = useMemo(
    () => data?.map((entry) => ({ ...entry, date: pendingMoves.get(entry.id) ?? entry.date })),
    [data, pendingMoves],
  );

  async function moveEntry(entry: Readonly<Entry>, date: string) {
    setMoveError(null);
    setPendingMoves((current) => new Map(current).set(entry.id, date));
    try {
      const updated = await updateMutation.mutateAsync({ id: entry.id, body: { date } });
      showEntryUndo({ entry, next: updated });
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : "Try again.";
      setMoveError(`Could not move "${entry.title}": ${reason}`);
    } finally {
      setPendingMoves((current) => {
        const next = new Map(current);
        next.delete(entry.id);
        return next;
      });
    }
  }

  return {
    entries,
    pendingMoves,
    moveError,
    dismissMoveError: () => setMoveError(null),
    moveEntry,
  };
}
