import { getTodayFolder, TODAY_FOLDERS } from "@housekeeping/domain/entry";
import { useNavigate } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { BulkActions } from "./bulk-actions";
import { formatFullDayHeading } from "./dates";
import { DayMonthStrip } from "./day-month-strip";
import { LoadMoreButton } from "./load-more-button";
import { useDoneTodayQuery, useEntriesQuery } from "./queries";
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
  const todayQuery = useEntriesQuery("today", { today, areaId, tagId });
  const doneQuery = useDoneTodayQuery({ today, areaId, tagId });
  const [entries, doneEntries] = keepLatestCopies(todayQuery.data ?? [], doneQuery.data ?? []);
  const rows = [...entries, ...doneEntries];

  const { selectAll, bulkActions, ...rowSelection } = useBulkSelection(rows);
  const hasActiveFilters = areaId !== undefined || tagId !== undefined;
  const hasError = todayQuery.error !== null || doneQuery.error !== null;
  const doneRef = useRef<HTMLDivElement>(null);

  const folderProps = {
    today,
    selection: isDesktop ? rowSelection : undefined,
    openEntryId,
    onOpenEntry: openEntry,
  };

  function updateSearch(patch: Readonly<ViewFilterSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  return (
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <p className="text-sm text-muted-foreground">{formatFullDayHeading(today)}</p>
        <DayMonthStrip today={today} />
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

      {todayQuery.error === null ? null : (
        <div className="px-3 pt-3 md:px-6">
          <TodayLoadError query={todayQuery}>
            Could not load {entries.length > 0 ? "all of today's" : "today's"} entries.
          </TodayLoadError>
        </div>
      )}
      {todayQuery.isLoading ? <TodaySkeleton /> : null}
      {!todayQuery.isLoading && !doneQuery.isFetching && !hasError && rows.length === 0 ? (
        <TodayEmpty hasActiveFilters={hasActiveFilters} />
      ) : null}
      {!todayQuery.isLoading &&
      (rows.length > 0 || doneQuery.isLoading || doneQuery.error !== null) ? (
        <div role="group" aria-label="Today entries">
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
            {/* Takes the focus from Retry, which goes away while the list loads again. */}
            <div ref={doneRef} tabIndex={-1} className="space-y-3 outline-none empty:hidden">
              {doneEntries.length === 0 ? null : (
                <TodayFolderSection
                  folder="done"
                  entries={doneEntries}
                  hasMore={doneQuery.hasNextPage}
                  {...folderProps}
                />
              )}
              {doneQuery.isLoading ? (
                <p role="status" className="py-2 text-sm text-muted-foreground">
                  Loading what you finished today...
                </p>
              ) : null}
              {doneQuery.error === null ? null : (
                <TodayLoadError query={doneQuery} onRetry={() => doneRef.current?.focus()}>
                  Could not load {doneEntries.length > 0 ? "everything" : "what"} you finished
                  today.
                </TodayLoadError>
              )}
              {doneQuery.hasNextPage ? (
                <LoadMoreButton
                  label="Load more done entries"
                  isLoading={doneQuery.isFetchingNextPage}
                  onLoadMore={() => void doneQuery.fetchNextPage()}
                />
              ) : null}
            </div>
          </div>
        </div>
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

interface TodayLoadErrorProps {
  query: Pick<
    ReturnType<typeof useEntriesQuery>,
    "isFetching" | "isFetchNextPageError" | "fetchNextPage" | "refetch"
  >;
  onRetry?: () => void;
  children: ReactNode;
}

function TodayLoadError({ query, onRetry, children }: Readonly<TodayLoadErrorProps>) {
  return (
    <Alert className="flex items-center justify-between gap-3">
      <span className="min-w-0 break-words">{children}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="text-foreground"
        disabled={query.isFetching}
        onClick={() => {
          onRetry?.();
          void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch());
        }}
      >
        <RotateCcw className="size-3.5" />
        Retry
      </Button>
    </Alert>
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
