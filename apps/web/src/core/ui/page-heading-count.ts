import { createContext, useContext, useEffect } from "react";

export interface PageHeadingCount {
  count: number;
  hasMore: boolean;
}

export function formatHeadingCount({ count, hasMore }: Readonly<PageHeadingCount>): string {
  return hasMore ? `${count}+` : String(count);
}

export function formatHeadingCountLabel({ count, hasMore }: Readonly<PageHeadingCount>): string {
  if (hasMore) {
    return `More than ${count} entries`;
  }
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}

type SetHeadingCount = (info: PageHeadingCount | null) => void;

export const PageHeadingCountContext = createContext<SetHeadingCount | null>(null);

/** Reports the active list view's loaded entry count to the app header beside `<h1>`. */
export function useReportPageHeadingCount(info: PageHeadingCount | null): void {
  const setHeadingCount = useContext(PageHeadingCountContext);
  const count = info?.count;
  const hasMore = info?.hasMore;

  useEffect(() => {
    if (setHeadingCount === null) {
      return;
    }
    if (count === undefined || hasMore === undefined) {
      setHeadingCount(null);
      return;
    }
    setHeadingCount({ count, hasMore });
    return () => setHeadingCount(null);
  }, [setHeadingCount, count, hasMore]);
}
