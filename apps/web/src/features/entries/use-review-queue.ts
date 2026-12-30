import { createContext, useContext } from "react";
import type { entryKeys } from "./queries";

export interface ActiveReviewQueue {
  queryKey: ReturnType<typeof entryKeys.view>;
  entryIds: readonly string[];
}

export interface ReviewSnapshot {
  queryKey: ReturnType<typeof entryKeys.view>;
  previousIds: readonly string[];
  currentId: string;
}

export interface ReviewQueueContextValue {
  setActiveQueue: (queue: Readonly<ActiveReviewQueue> | null) => void;
  captureSnapshot: (currentId: string) => ReviewSnapshot | null;
  resolveNextEntryId: (
    snapshot: Readonly<ReviewSnapshot> | null,
    options: Readonly<{ deleted: boolean }>,
  ) => string | undefined;
}

export const ReviewQueueContext = createContext<ReviewQueueContextValue | null>(null);

export function useReviewQueue(): ReviewQueueContextValue {
  const context = useContext(ReviewQueueContext);
  if (context === null) {
    throw new Error("useReviewQueue must be used within a ReviewQueueProvider.");
  }
  return context;
}
