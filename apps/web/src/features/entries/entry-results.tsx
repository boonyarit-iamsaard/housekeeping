import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { EntryRow } from "./entry-row";
import type { EntryTableProps } from "./entry-table";
import { EntryTable } from "./entry-table";
import { LoadMoreButton } from "./load-more-button";

export interface EntryResultsProps extends EntryTableProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  /** Omit Status in phone rows when the screen already implies it. */
  omitStatus?: boolean;
}

/** The loaded Entries of a view: a table on desktop, a list on phones. */
export function EntryResults({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  omitStatus,
  ...table
}: Readonly<EntryResultsProps>) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  return (
    <div className="space-y-4 pb-4">
      {isDesktop ? (
        <EntryTable {...table} />
      ) : (
        <ul className="surface-sheet mx-3 mt-3 divide-y rounded-xl border" aria-label={table.label}>
          {table.entries.map((entry) => (
            <li key={entry.id} className="group/item">
              <EntryRow
                entry={entry}
                selected={entry.id === table.openEntryId}
                omitStatus={omitStatus}
                onSelect={(selected) => table.onOpenEntry(selected.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {hasNextPage ? (
        <LoadMoreButton isLoading={isFetchingNextPage} onLoadMore={onLoadMore} />
      ) : null}
    </div>
  );
}
