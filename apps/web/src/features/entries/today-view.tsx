import { getTodayFolder, TODAY_FOLDERS } from "@housekeeping/domain/entry";
import { useNavigate } from "@tanstack/react-router";
import { type ComponentProps, useRef } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { BulkActions } from "./bulk-actions";
import { DayMonthStrip } from "./day-month-strip";
import { LoadMoreButton } from "./load-more-button";
import { useDoneTodayQuery, useEntriesQuery } from "./queries";
import { QuickCapture } from "./quick-capture";
import { SelectAllCheckbox } from "./select-all-checkbox";
import { TodayFolderSection } from "./today-folder";
import { useBulkSelection } from "./use-bulk-selection";
import { useLocalToday } from "./use-local-today";
import { useOpenEntry } from "./use-open-entry";
import { ClearFiltersButton, ViewFilters } from "./view-filters";
import type { ViewFilterSearch } from "./view-search";
import { ListEmpty, ListLoadError } from "./view-status";
import { focusFirstToolbarControl } from "./toolbar-fit";
import { ViewToolbar } from "./view-toolbar";

export interface TodayViewProps {
  search: ViewFilterSearch;
}

/** Today's Entries, in folders instead of the other views' table. */
export function TodayView({ search }: Readonly<TodayViewProps>) {
  const { areaId, tagId } = search;
  const today = useLocalToday();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const navigate = useNavigate();
  const { openEntryId, openEntry } = useOpenEntry();
  const todayQuery = useEntriesQuery("today", { today, areaId, tagId });
  const doneQuery = useDoneTodayQuery({ today, areaId, tagId });
  const [entries, doneEntries] = keepLatestCopies(todayQuery.data ?? [], doneQuery.data ?? []);
  const rows = [...entries, ...doneEntries];

  const { selectAll, bulkActions, ...rowSelection } = useBulkSelection(rows);
  const activeFilterCount = [areaId, tagId].filter((id) => id !== undefined).length;
  const hasActiveFilters = activeFilterCount > 0;
  const hasError = todayQuery.error !== null || doneQuery.error !== null;
  const isEmpty = !todayQuery.isLoading && !doneQuery.isFetching && !hasError && rows.length === 0;
  const isFilteredEmpty = isEmpty && hasActiveFilters;
  const toolbarRef = useRef<HTMLDivElement>(null);

  const folderProps = {
    today,
    selection: isDesktop ? rowSelection : undefined,
    openEntryId,
    onOpenEntry: openEntry,
  };

  function updateSearch(patch: Readonly<ViewFilterSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  function clearFiltersAndFocus() {
    updateSearch({ areaId: undefined, tagId: undefined });
    focusFirstToolbarControl(toolbarRef.current);
  }

  const viewFilters = (
    <ViewFilters
      areaId={areaId ?? ""}
      tagId={tagId ?? ""}
      onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
      onTagChange={(next) => updateSearch({ tagId: next || undefined })}
      showClear={!isFilteredEmpty}
    />
  );

  return (
    <div>
      <div className="space-y-2.5 border-b px-3 pb-2.5 md:space-y-3 md:px-6 md:py-3">
        <DayMonthStrip today={today} />
        <QuickCapture
          defaultDate={today}
          filter={{ areaId, tagId }}
          placeholder="Add a task for today..."
          renderToolbar={(chips) => (
            <ViewToolbar
              containerRef={toolbarRef}
              left={chips}
              filters={viewFilters}
              activeFilterCount={activeFilterCount}
            />
          )}
        />
      </div>

      <ListLoadError
        isShown={todayQuery.error !== null}
        message={`Could not load ${entries.length > 0 ? "all of today's" : "today's"} entries.`}
        isFetching={todayQuery.isFetching}
        onRetry={() => retryLoad(todayQuery)}
        className="mt-3 md:mx-6"
      />
      {todayQuery.isLoading ? <TodaySkeleton /> : null}
      {isEmpty ? (
        <ListEmpty
          heading={
            hasActiveFilters ? "No entries match your filters." : "Nothing planned for today."
          }
          hint={
            hasActiveFilters
              ? "Clear the filters to see the rest of today."
              : "Add an entry above, or give one from the Inbox today's date."
          }
          action={
            hasActiveFilters ? (
              <ClearFiltersButton variant="outline" onClick={clearFiltersAndFocus} />
            ) : undefined
          }
        />
      ) : null}
      {!todayQuery.isLoading &&
      (rows.length > 0 || doneQuery.isLoading || doneQuery.error !== null) ? (
        <fieldset aria-label="Today entries" className="min-w-0">
          {isDesktop && rows.length > 0 ? (
            <BulkActions {...bulkActions} selectAll={<SelectAllCheckbox {...selectAll} />} />
          ) : null}
          <div className="@container space-y-3 px-3 py-3 md:px-6 [&_:is(button,input)]:scroll-mt-14">
            {TODAY_FOLDERS.map((folder) => {
              const folderEntries = entries.filter(
                (entry) => getTodayFolder({ ...entry, today }) === folder,
              );
              return folderEntries.length === 0 ? null : (
                <TodayFolderSection
                  key={folder}
                  folder={folder}
                  entries={folderEntries}
                  hasMore={todayQuery.hasNextPage}
                  {...folderProps}
                />
              );
            })}
            {todayQuery.hasNextPage ? (
              <LoadMoreButton
                isLoading={todayQuery.isFetchingNextPage}
                onLoadMore={() => void todayQuery.fetchNextPage()}
              />
            ) : null}
            <DoneToday query={doneQuery} entries={doneEntries} folderProps={folderProps} />
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}

interface DoneTodayProps {
  query: ReturnType<typeof useDoneTodayQuery>;
  entries: readonly Entry[];
  folderProps: Omit<ComponentProps<typeof TodayFolderSection>, "folder" | "entries" | "hasMore">;
}

function DoneToday({ query, entries, folderProps }: Readonly<DoneTodayProps>) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    // Takes the focus from Retry, which goes away while the list loads again.
    <div ref={containerRef} tabIndex={-1} className="space-y-3 outline-none empty:hidden">
      {entries.length === 0 ? null : (
        <TodayFolderSection
          folder="done"
          entries={entries}
          hasMore={query.hasNextPage}
          {...folderProps}
        />
      )}
      {query.isLoading ? (
        <output className="block py-2 text-sm text-muted-foreground">
          Loading what you finished today...
        </output>
      ) : null}
      {query.error === null ? null : (
        <ListLoadError
          isShown
          message={`Could not load ${entries.length > 0 ? "everything" : "what"} you finished today.`}
          isFetching={query.isFetching}
          onRetry={() => {
            containerRef.current?.focus();
            retryLoad(query);
          }}
          className="mx-0 lg:mx-0"
        />
      )}
      {query.hasNextPage ? (
        <LoadMoreButton
          label="Load more done entries"
          isLoading={query.isFetchingNextPage}
          onLoadMore={() => void query.fetchNextPage()}
        />
      ) : null}
    </div>
  );
}

/** While both lists refresh, an Entry can be in each. Its newer copy says where it belongs. */
function keepLatestCopies(entries: readonly Entry[], doneEntries: readonly Entry[]) {
  const updatedAt = new Map(doneEntries.map((entry) => [entry.id, entry.updatedAt]));
  const unfinished = entries.filter((entry) => entry.updatedAt > (updatedAt.get(entry.id) ?? ""));
  const unfinishedIds = new Set(unfinished.map((entry) => entry.id));
  return [unfinished, doneEntries.filter((entry) => !unfinishedIds.has(entry.id))] as const;
}

function retryLoad(
  query: Pick<
    ReturnType<typeof useEntriesQuery>,
    "isFetchNextPageError" | "fetchNextPage" | "refetch"
  >,
) {
  if (query.isFetchNextPageError) {
    void query.fetchNextPage();
  } else {
    void query.refetch();
  }
}

/** The outline of one folder, so that the first Entries do not move the page much. */
function TodaySkeleton() {
  return (
    <div>
      <output className="sr-only">Loading today's entries</output>
      {/* The room that the bulk actions bar will take. */}
      <div className="h-12.25 border-b max-md:hidden" />
      <div className="px-3 py-3 md:px-6">
        <div className="h-6.5 w-1/3 rounded-t-lg bg-muted md:w-1/4" />
        <div className="rounded-xl rounded-tl-none bg-muted p-1.25">
          <div className="surface-sheet divide-y rounded-md">
            {["w-3/5", "w-2/5", "w-1/2"].map((width) => (
              <div key={width} className="flex h-11 items-center gap-4 px-4.5 hover-only:md:h-9.5">
                <div className="size-2 rounded-full bg-muted" />
                <div className={cn("h-3 rounded-full bg-muted", width)} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
