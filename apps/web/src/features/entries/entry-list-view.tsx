import { useNavigate } from "@tanstack/react-router";
import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EntryResults } from "./entry-results";
import type { EntryView } from "./queries";
import { useEntriesQuery } from "./queries";
import type { QuickCaptureStatus } from "./quick-capture";
import { QuickCapture } from "./quick-capture";
import { useOpenEntry } from "./use-open-entry";
import { ViewFilters } from "./view-filters";
import type { EntryListSearch } from "./view-search";
import { toEntrySort } from "./view-search";
import { ListEmpty, ListLoadError, ListSkeleton } from "./view-status";

export interface EntryListQuickCaptureConfig {
  defaultDate: string | null;
  defaultStatus?: QuickCaptureStatus;
  placeholder: string;
}

export interface EntryListViewProps {
  view: EntryView;
  search: EntryListSearch;
  subtitle: string;
  quickCapture?: EntryListQuickCaptureConfig;
  errorFallback: string;
  emptyMessage: string;
  emptyHint?: string;
  listAriaLabel: string;
  today?: string;
}

export function EntryListView({
  view,
  search,
  subtitle,
  quickCapture,
  errorFallback,
  emptyMessage,
  emptyHint = "Clear the filters to see the rest of this view.",
  listAriaLabel,
  today,
}: Readonly<EntryListViewProps>) {
  const { areaId, tagId } = search;
  const sort = toEntrySort(search);
  const navigate = useNavigate();
  const { openEntryId, openEntry } = useOpenEntry();

  const query = useEntriesQuery(view, {
    today,
    areaId,
    tagId,
    sort,
  });
  const {
    data: entries = [],
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = query;

  const hasActiveFilters = areaId !== undefined || tagId !== undefined;

  function updateSearch(patch: Readonly<EntryListSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  return (
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <p className="text-sm text-muted-foreground">{subtitle}</p>

        {quickCapture ? (
          <QuickCapture
            defaultDate={quickCapture.defaultDate}
            defaultStatus={quickCapture.defaultStatus}
            filter={{ areaId, tagId }}
            placeholder={quickCapture.placeholder}
          />
        ) : null}

        <div className="flex flex-wrap items-center gap-2 *:min-w-0">
          <ViewFilters
            areaId={areaId ?? ""}
            tagId={tagId ?? ""}
            onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
            onTagChange={(next) => updateSearch({ tagId: next || undefined })}
          />

          {sort !== undefined ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-10 md:min-h-8"
              onClick={() => updateSearch({ sort: undefined, direction: undefined })}
            >
              <ArrowUpDown className="size-3.5" aria-hidden="true" />
              Default order
            </Button>
          ) : null}
        </div>
      </div>

      {error !== null && !query.isFetchNextPageError ? (
        <div className="mx-3 mt-3 lg:mx-6">
          <ListLoadError
            isFetching={query.isFetching}
            isFetchNextPageError={query.isFetchNextPageError}
            fetchNextPage={() => query.fetchNextPage()}
            refetch={() => query.refetch()}
          >
            {error instanceof Error ? error.message : errorFallback}
          </ListLoadError>
        </div>
      ) : null}
      {isLoading ? <ListSkeleton label={listAriaLabel} /> : null}
      {!isLoading && error === null && entries.length === 0 ? (
        <ListEmpty
          heading={hasActiveFilters ? "No entries match your filters." : emptyMessage}
          hint={hasActiveFilters ? "Clear the filters to see the rest of this view." : emptyHint}
          onClearFilters={
            hasActiveFilters
              ? () => updateSearch({ areaId: undefined, tagId: undefined })
              : undefined
          }
        />
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <>
          <EntryResults
            entries={entries}
            label={listAriaLabel}
            openEntryId={openEntryId}
            onOpenEntry={openEntry}
            sort={sort}
            onSortChange={(next) => updateSearch({ sort: next.column, direction: next.direction })}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
          />
          {error !== null && query.isFetchNextPageError ? (
            <div className="mx-3 mb-4 lg:mx-6">
              <ListLoadError
                isFetching={query.isFetching}
                isFetchNextPageError={query.isFetchNextPageError}
                fetchNextPage={() => query.fetchNextPage()}
                refetch={() => query.refetch()}
              >
                {error instanceof Error ? error.message : errorFallback}
              </ListLoadError>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
