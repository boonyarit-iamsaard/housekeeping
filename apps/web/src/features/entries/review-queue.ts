export interface NextReviewEntryInput {
  /** IDs in visible order before the save or delete. */
  previousIds: readonly string[];
  /** The Entry that was just saved or deleted. */
  currentId: string;
  /** IDs in visible order after the mutation refetched (`null` when deleted). */
  nextIds: readonly string[] | null;
}

/**
 * Picks the next Entry to open during review, or `undefined` when details should close.
 *
 * - If the Entry is still in the list after saving, returns `undefined`.
 * - Otherwise returns the first Entry after `currentId` in `previousIds` that still exists in
 *   `nextIds` (or the immediate next ID in `previousIds` when `nextIds` is `null` on delete).
 * - Returns `undefined` when `currentId` is missing or is the last loaded Entry.
 */
export function pickNextReviewEntryId({
  previousIds,
  currentId,
  nextIds,
}: Readonly<NextReviewEntryInput>): string | undefined {
  if (nextIds?.includes(currentId)) {
    return undefined;
  }

  const index = previousIds.indexOf(currentId);
  if (index === -1) {
    return undefined;
  }

  if (nextIds === null) {
    return previousIds[index + 1];
  }

  const remaining = new Set(nextIds);
  for (let i = index + 1; i < previousIds.length; i += 1) {
    const candidate = previousIds[i];
    if (candidate !== undefined && remaining.has(candidate)) {
      return candidate;
    }
  }

  return undefined;
}
