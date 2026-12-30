import type { InfiniteData } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useCallback, useMemo, useRef } from "react";
import type { EntryListResponse } from "@/core/api/generated/types.gen";
import { pickNextReviewEntryId } from "./review-queue";
import type { ActiveReviewQueue, ReviewSnapshot } from "./use-review-queue";
import { ReviewQueueContext } from "./use-review-queue";

export interface ReviewQueueProviderProps {
  children: ReactNode;
}

export function ReviewQueueProvider({ children }: Readonly<ReviewQueueProviderProps>) {
  const queryClient = useQueryClient();
  const activeQueueRef = useRef<Readonly<ActiveReviewQueue> | null>(null);

  const setActiveQueue = useCallback((queue: Readonly<ActiveReviewQueue> | null) => {
    activeQueueRef.current = queue;
  }, []);

  const captureSnapshot = useCallback((currentId: string): ReviewSnapshot | null => {
    const queue = activeQueueRef.current;
    if (queue === null) {
      return null;
    }
    return {
      queryKey: queue.queryKey,
      previousIds: [...queue.entryIds],
      currentId,
    };
  }, []);

  const resolveNextEntryId = useCallback(
    (snapshot: Readonly<ReviewSnapshot> | null, options: Readonly<{ deleted: boolean }>) => {
      if (snapshot === null) {
        return undefined;
      }

      if (options.deleted) {
        return pickNextReviewEntryId({
          previousIds: snapshot.previousIds,
          currentId: snapshot.currentId,
          nextIds: null,
        });
      }

      const data = queryClient.getQueryData<InfiniteData<EntryListResponse>>(snapshot.queryKey);
      if (data === undefined) {
        return undefined;
      }

      const nextIds = data.pages.flatMap((page) => page.items.map((item) => item.id));
      return pickNextReviewEntryId({
        previousIds: snapshot.previousIds,
        currentId: snapshot.currentId,
        nextIds,
      });
    },
    [queryClient],
  );

  const value = useMemo(
    () => ({ setActiveQueue, captureSnapshot, resolveNextEntryId }),
    [setActiveQueue, captureSnapshot, resolveNextEntryId],
  );

  return <ReviewQueueContext.Provider value={value}>{children}</ReviewQueueContext.Provider>;
}
