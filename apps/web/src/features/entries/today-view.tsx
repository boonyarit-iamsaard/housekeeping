import { getTodayFolder, TODAY_FOLDERS } from "@housekeeping/domain/entry";
import { useNavigate } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/core/ui/cn";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { BulkActions } from "./bulk-actions";
import { formatFullDayHeading } from "./dates";
import { LoadMoreButton } from "./load-more-button";
import { useEntriesQuery } from "./queries";
import { QuickCapture } from "./quick-capture";
import { SelectAllCheckbox } from "./select-all-checkbox";
import { TodayFolderSection } from "./today-folder";
import { useBulkSelection } from "./use-bulk-selection";
import { useLocalToday } from "./use-local-today";
import { useOpenEntry } from "./use-open-entry";
import { ViewFilters } from "./view-filters";
import type { ViewFilterSearch } from "./view-search";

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
  const {
    data: entries = [],
    isLoading,
    error,
    isFetching,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useEntriesQuery("today", { today, areaId, tagId });

  const { selectAll, bulkActions, ...rowSelection } = useBulkSelection(entries);
  const hasActiveFilters = areaId !== undefined || tagId !== undefined;

  function updateSearch(patch: Readonly<ViewFilterSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  return (
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <p className="text-sm text-muted-foreground">{formatFullDayHeading(today)}</p>
        <QuickCapture
          defaultDate={today}
          filter={{ areaId, tagId }}
          placeholder="Add a task for today..."
        />
        <div className="flex flex-wrap items-center gap-2 *:min-w-0">
          <ViewFilters
            areaId={areaId ?? ""}
            tagId={tagId ?? ""}
            onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
            onTagChange={(next) => updateSearch({ tagId: next || undefined })}
          />
        </div>
      </div>

      {error !== null ? (
        <div className="px-3 pt-3 md:px-6">
          <Alert className="flex items-center justify-between gap-3">
            <span className="min-w-0 break-words">
              Could not load {entries.length > 0 ? "all of today's" : "today's"} entries.
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-foreground"
              disabled={isFetching}
              onClick={() => void (isFetchNextPageError ? fetchNextPage() : refetch())}
            >
              <RotateCcw className="size-3.5" />
              Retry
            </Button>
          </Alert>
        </div>
      ) : null}
      {isLoading ? <TodaySkeleton /> : null}
      {!isLoading && error === null && entries.length === 0 ? (
        <TodayEmpty hasActiveFilters={hasActiveFilters} />
      ) : null}
      {entries.length > 0 ? (
        <div role="group" aria-label="Today entries">
          {isDesktop ? (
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
                  hasMore={hasNextPage}
                  today={today}
                  selection={isDesktop ? rowSelection : undefined}
                  openEntryId={openEntryId}
                  onOpenEntry={openEntry}
                />
              );
            })}
            {hasNextPage ? (
              <LoadMoreButton
                isLoading={isFetchingNextPage}
                onLoadMore={() => void fetchNextPage()}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The outline of one folder, so that the first Entries do not move the page much. */
function TodaySkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading today's entries</span>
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

function TodayEmpty({ hasActiveFilters }: Readonly<{ hasActiveFilters: boolean }>) {
  return (
    <div className="px-6 py-16 text-center text-sm text-muted-foreground">
      <p className="text-base font-bold text-foreground">
        {hasActiveFilters ? "No entries match your filters." : "Nothing planned for today."}
      </p>
      <p className="mt-1">
        {hasActiveFilters
          ? "Clear the filters to see the rest of today."
          : "Add an entry above, or give one from the Inbox today's date."}
      </p>
    </div>
  );
}
