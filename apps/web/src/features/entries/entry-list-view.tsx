import { useNavigate } from "@tanstack/react-router";
import { ArrowUpDown } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { PageIntro } from "@/components/ui/page-intro";
import { useReportPageHeadingCount } from "@/core/ui/page-heading-count";
import { getLocalToday } from "./dates";
import { EntryResults } from "./entry-results";
import type { EntryView } from "./queries";
import { entryKeys, useEntriesQuery } from "./queries";
import type { QuickCaptureStatus } from "./quick-capture";
import { QuickCapture } from "./quick-capture";
import { useOpenEntry } from "./use-open-entry";
import { ClearFiltersButton, ViewFilters } from "./view-filters";
import { useReviewQueue } from "./use-review-queue";
import type { EntryListSearch } from "./view-search";
import { toEntrySort } from "./view-search";
import { ListEmpty, ListLoadError, ListSkeleton } from "./view-status";
import { focusFirstToolbarControl } from "./toolbar-fit";
import { ViewToolbar } from "./view-toolbar";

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
  errorMessage: string;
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
  errorMessage,
  emptyMessage,
  emptyHint = "Clear the filters to see the rest of this view.",
  listAriaLabel,
  today,
}: Readonly<EntryListViewProps>) {
  const { areaId, tagId } = search;
  const sort = toEntrySort(search);
  const navigate = useNavigate();
  const { openEntryId, openEntry } = useOpenEntry();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const { setActiveQueue } = useReviewQueue();
  const effectiveToday = today ?? getLocalToday();

  const query = useEntriesQuery(view, {
    today: effectiveToday,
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
  useReportPageHeadingCount(
    !isLoading && error === null ? { count: entries.length, hasMore: hasNextPage } : null,
  );

  useEffect(() => {
    setActiveQueue({
      queryKey: entryKeys.view(view, { today: effectiveToday, areaId, tagId, sort }),
      entryIds: entries.map((entry) => entry.id),
    });
    return () => setActiveQueue(null);
  }, [setActiveQueue, view, effectiveToday, areaId, tagId, sort, entries]);

  const activeFilterCount = [areaId, tagId].filter((id) => id !== undefined).length;
  const hasActiveFilters = activeFilterCount > 0;
  const isEmpty = !isLoading && error === null && entries.length === 0;
  const isFilteredEmpty = isEmpty && hasActiveFilters;

  function updateSearch(patch: Readonly<EntryListSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  function clearFiltersAndFocus() {
    updateSearch({ areaId: undefined, tagId: undefined });
    focusFirstToolbarControl(toolbarRef.current);
  }

  const filterControls = (
    <div className="flex flex-wrap items-center gap-2 max-md:w-full">
      <ViewFilters
        areaId={areaId ?? ""}
        tagId={tagId ?? ""}
        onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
        onTagChange={(next) => updateSearch({ tagId: next || undefined })}
        showClear={!isFilteredEmpty}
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
  );

  return (
    <div>
      <div className="space-y-2.5 border-b px-3 pb-2.5 md:px-6 md:py-3">
        {quickCapture ? (
          <>
            <PageIntro>{subtitle}</PageIntro>
            <QuickCapture
              defaultDate={quickCapture.defaultDate}
              defaultStatus={quickCapture.defaultStatus}
              filter={{ areaId, tagId }}
              placeholder={quickCapture.placeholder}
              renderToolbar={(chips) => (
                <ViewToolbar
                  containerRef={toolbarRef}
                  left={chips}
                  filters={filterControls}
                  activeFilterCount={activeFilterCount}
                />
              )}
            />
          </>
        ) : (
          <ViewToolbar
            containerRef={toolbarRef}
            left={<PageIntro>{subtitle}</PageIntro>}
            filters={filterControls}
            activeFilterCount={activeFilterCount}
          />
        )}
      </div>

      <ListLoadError
        isShown={error !== null && !query.isFetchNextPageError}
        message={errorMessage}
        isFetching={query.isFetching}
        onRetry={() => void query.refetch()}
        className="mt-3"
      />
      {isLoading ? <ListSkeleton label={listAriaLabel} /> : null}
      {isEmpty ? (
        <ListEmpty
          heading={hasActiveFilters ? "No entries match your filters." : emptyMessage}
          hint={hasActiveFilters ? "Clear the filters to see the rest of this view." : emptyHint}
          action={
            hasActiveFilters ? (
              <ClearFiltersButton variant="outline" onClick={clearFiltersAndFocus} />
            ) : undefined
          }
        />
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <>
          <EntryResults
            entries={entries}
            label={listAriaLabel}
            view={view === "today" ? "inbox" : view}
            openEntryId={openEntryId}
            onOpenEntry={openEntry}
            omitStatus
            sort={sort}
            onSortChange={(next) =>
              updateSearch({ sort: next?.column, direction: next?.direction })
            }
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
          />
          <ListLoadError
            isShown={error !== null && query.isFetchNextPageError}
            message={errorMessage}
            isFetching={query.isFetching}
            onRetry={() => void query.fetchNextPage()}
            className="mb-4"
          />
        </>
      ) : null}
    </div>
  );
}
