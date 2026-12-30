import { buildFutureLogMonths, isValidIsoMonth } from "@housekeeping/domain/entry";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { useEscapeLayer } from "@/core/ui/escape-stack";
import { formatMonthHeading, formatMonthName, getLocalToday } from "@/features/entries/dates";
import { EntryRow } from "@/features/entries/entry-row";
import { LoadMoreButton } from "@/features/entries/load-more-button";
import { useFutureLogEntriesQuery } from "@/features/entries/queries";
import { QuickCapture } from "@/features/entries/quick-capture";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { ClearFiltersButton, ViewFilters } from "@/features/entries/view-filters";
import type { ViewFilterSearch } from "@/features/entries/view-search";
import { validateViewFilterSearch } from "@/features/entries/view-search";
import { ListLoadError } from "@/features/entries/view-status";
import { focusFirstToolbarControl } from "@/features/entries/toolbar-fit";
import { ViewToolbar } from "@/features/entries/view-toolbar";

export interface FutureLogSearch extends ViewFilterSearch {
  /** The month to scroll to (`YYYY-MM`). */
  month?: string;
}

function validateFutureLogSearch(search: Record<string, unknown>): FutureLogSearch {
  const { month } = search;
  return {
    month: typeof month === "string" && isValidIsoMonth(month) ? month : undefined,
    ...validateViewFilterSearch(search),
  };
}

export const Route = createFileRoute("/_app/future-log")({
  validateSearch: validateFutureLogSearch,
  component: FutureLogPage,
});

function jumpToYear(year: string) {
  document.getElementById(`future-log-year-${year}`)?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
}

function FutureLogPage() {
  const today = getLocalToday();
  const [includeClosed, setIncludeClosed] = useState(false);
  const { month: targetMonth, areaId, tagId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [addingMonth, setAddingMonth] = useState<string | null>(null);
  const { openEntryId, openEntry } = useOpenEntry();
  const toolbarRef = useRef<HTMLDivElement>(null);

  const query = useFutureLogEntriesQuery({ today, includeClosed, areaId, tagId });
  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const activeFilterCount =
    [areaId, tagId].filter((id) => id !== undefined).length + (includeClosed ? 1 : 0);
  const hasActiveFilters = areaId !== undefined || tagId !== undefined;
  const isFilteredEmpty = data?.length === 0 && !query.isPlaceholderData && hasActiveFilters;

  function updateSearch(patch: Readonly<ViewFilterSearch>) {
    void navigate({ search: (prev) => ({ ...prev, ...patch }) });
  }

  function clearFiltersAndFocus() {
    updateSearch({ areaId: undefined, tagId: undefined });
    focusFirstToolbarControl(toolbarRef.current);
  }

  const { entriesByMonth, yearGroups } = useMemo(() => {
    const entries = data ?? [];
    const months = buildFutureLogMonths({
      today,
      entryDates: entries.map((entry) => entry.date),
    });
    const byMonth = new Map<string, Entry[]>();
    for (const entry of entries) {
      if (entry.date === null) {
        continue;
      }
      const monthKey = entry.date.slice(0, 7);
      const bucket = byMonth.get(monthKey) ?? [];
      bucket.push(entry);
      byMonth.set(monthKey, bucket);
    }

    const groups: { year: string; months: string[] }[] = [];
    for (const month of months) {
      const year = month.slice(0, 4);
      const last = groups.at(-1);
      if (last?.year === year) {
        last.months.push(month);
      } else {
        groups.push({ year, months: [month] });
      }
    }
    return { entriesByMonth: byMonth, yearGroups: groups };
  }, [today, data]);

  // Pages come in date order, so everything from the last loaded month on may have more entries.
  const partialFrom = hasNextPage ? data?.at(-1)?.date?.slice(0, 7) : undefined;

  const hasLoaded = data !== undefined;
  useEffect(() => {
    if (!hasLoaded || targetMonth === undefined) {
      return;
    }
    const heading = document.getElementById(`month-heading-${targetMonth}`);
    heading?.scrollIntoView({ block: "start" });
    // The keyboard goes on from the month, not from the top of the page.
    heading?.focus({ preventScroll: true });
  }, [hasLoaded, targetMonth]);

  return (
    <div>
      <div className="border-b px-3 pb-2.5 pt-2 md:px-6 md:py-3">
        <ViewToolbar
          containerRef={toolbarRef}
          left={
            <nav
              aria-label="Jump to year"
              className="surface-sheet inline-flex items-center gap-0.5 rounded-md border p-0.5"
            >
              {yearGroups.map(({ year }) => (
                <Button
                  key={year}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-10 rounded-sm px-2.5 md:h-7 md:min-h-7"
                  disabled={!hasLoaded}
                  onClick={() => jumpToYear(year)}
                >
                  {year}
                </Button>
              ))}
            </nav>
          }
          filters={
            <div className="flex flex-wrap items-center gap-2 max-md:w-full">
              <ViewFilters
                areaId={areaId ?? ""}
                tagId={tagId ?? ""}
                onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
                onTagChange={(next) => updateSearch({ tagId: next || undefined })}
                showClear={!isFilteredEmpty}
              />

              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 whitespace-nowrap text-sm max-md:w-full md:min-h-8">
                <input
                  type="checkbox"
                  checked={includeClosed}
                  onChange={(event) => setIncludeClosed(event.target.checked)}
                />
                <span>Show Done &amp; Dropped</span>
              </label>
            </div>
          }
          activeFilterCount={activeFilterCount}
        />
      </div>

      <ListLoadError
        isShown={error !== null && !query.isFetchNextPageError}
        message="Could not load Future Log entries."
        isFetching={query.isFetching}
        onRetry={() => void query.refetch()}
        className="mt-3"
      />
      {isLoading ? <FutureLogSkeleton /> : null}

      {data !== undefined ? (
        <div className="px-3 pb-8 md:px-6">
          {data.length === 0 && !query.isPlaceholderData ? (
            <FutureLogEmpty hasActiveFilters={hasActiveFilters} onClear={clearFiltersAndFocus} />
          ) : null}

          <div className="@container">
            {yearGroups.map(({ year, months }) => {
              const yearCount = months.reduce(
                (count, month) => count + (entriesByMonth.get(month)?.length ?? 0),
                0,
              );
              const isPartial = partialFrom !== undefined && year >= partialFrom.slice(0, 4);

              return (
                <div key={year} id={`future-log-year-${year}`} data-year={year}>
                  <div className="sticky top-[env(safe-area-inset-top)] z-10 -mx-3 mt-4 flex items-baseline gap-2.5 bg-background px-4 py-2 md:-mx-6 md:top-[calc(3.5rem+env(safe-area-inset-top))] md:px-6">
                    <h2 className="text-lg font-extrabold">{year}</h2>
                    {yearCount > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {formatEntryCount({ count: yearCount, isPartial })}
                      </p>
                    ) : null}
                  </div>

                  {/* The scroll margin keeps months and focused controls clear of the pinned year. */}
                  <div className="grid grid-cols-2 gap-2 *:min-w-0 @3xl:grid-cols-4 max-md:[&_h3]:-scroll-mt-1 md:[&_:is(h3,button,input)]:scroll-mt-12">
                    {months.map((month) => (
                      <FutureLogMonth
                        key={month}
                        month={month}
                        entries={entriesByMonth.get(month) ?? []}
                        isPartial={partialFrom !== undefined && month >= partialFrom}
                        isCurrent={month === today.slice(0, 7)}
                        isTarget={month === targetMonth}
                        isAdding={month === addingMonth}
                        onAddingChange={(isAdding) => setAddingMonth(isAdding ? month : null)}
                        filter={{ areaId, tagId }}
                        openEntryId={openEntryId}
                        onOpenEntry={openEntry}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {hasNextPage ? (
            <div className="space-y-2 pt-6">
              <p className="text-center text-xs text-muted-foreground">
                More upcoming entries exist — load more to see later months.
              </p>
              <LoadMoreButton
                isLoading={isFetchingNextPage}
                onLoadMore={() => void fetchNextPage()}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      <ListLoadError
        isShown={error !== null && query.isFetchNextPageError}
        message="Could not load more Future Log entries."
        isFetching={query.isFetching}
        onRetry={() => void fetchNextPage()}
        className="mb-4"
      />
    </div>
  );
}

function formatEntryCount({
  count,
  isPartial,
}: Readonly<{ count: number; isPartial: boolean }>): string {
  return `${count}${isPartial ? "+" : ""} ${count === 1 && !isPartial ? "entry" : "entries"}`;
}

interface FutureLogEmptyProps {
  hasActiveFilters: boolean;
  onClear: () => void;
}

function FutureLogEmpty({ hasActiveFilters, onClear }: Readonly<FutureLogEmptyProps>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-6 text-sm text-muted-foreground">
      <div>
        <p className="font-bold text-foreground">
          {hasActiveFilters ? "No entries match your filters." : "Nothing planned yet."}
        </p>
        <p>
          {hasActiveFilters
            ? "Clear the filters to see the rest of Future Log."
            : "Add an entry to any month below."}
        </p>
      </div>
      {hasActiveFilters ? <ClearFiltersButton variant="outline" onClick={onClear} /> : null}
    </div>
  );
}

interface FutureLogMonthProps {
  month: string;
  entries: readonly Entry[];
  /** More of this month's entries may be on a page that is not loaded yet. */
  isPartial: boolean;
  isCurrent: boolean;
  /** The month chosen in the address. */
  isTarget: boolean;
  isAdding: boolean;
  onAddingChange: (isAdding: boolean) => void;
  filter: Readonly<ViewFilterSearch>;
  openEntryId: string | undefined;
  onOpenEntry: (entryId: string) => void;
}

/** A raised card with its entries, or a small faint cell while the month is empty. */
function FutureLogMonth({
  month,
  entries,
  isPartial,
  isCurrent,
  isTarget,
  isAdding,
  onAddingChange,
  filter,
  openEntryId,
  onOpenEntry,
}: Readonly<FutureLogMonthProps>) {
  const heading = formatMonthHeading(month);
  const hasEntries = entries.length > 0;
  const isCard = hasEntries || isAdding;
  const addButtonRef = useRef<HTMLButtonElement>(null);

  function closeAdding() {
    // The focused field goes away, so the keyboard returns to the button that opened it.
    addButtonRef.current?.focus();
    onAddingChange(false);
  }

  useEscapeLayer(isAdding, closeAdding);

  return (
    <section
      aria-labelledby={`month-heading-${month}`}
      data-month={month}
      className={
        isCard
          ? "surface-sheet col-span-full rounded-xl border @3xl:grid @3xl:grid-cols-[13rem_1fr]"
          : "surface-sheet-faint rounded-md"
      }
    >
      <div
        className={cn(
          isCard &&
            "rounded-t-xl border-b bg-muted/55 @3xl:rounded-l-xl @3xl:rounded-tr-none @3xl:border-b-0 @3xl:border-r",
        )}
      >
        <div className="flex h-11 items-center gap-1 pl-4 pr-1.5">
          <h3
            id={`month-heading-${month}`}
            tabIndex={-1}
            aria-label={heading}
            // Late months cannot scroll all the way up, so the chosen one is marked too.
            aria-current={ariaCurrentValue({ isCurrent, isTarget })}
            className={cn(
              "truncate rounded-sm text-sm/6 font-extrabold",
              !isCard && "font-bold text-muted-foreground",
              (isCurrent || isTarget) && "-ml-2 px-2",
              isTarget && !isCurrent && "tint",
              isCurrent && "bg-primary text-primary-foreground",
            )}
          >
            {formatMonthName(month)}
          </h3>
          <MonthEntryCount count={entries.length} isPartial={isPartial} />

          <Button
            ref={addButtonRef}
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              "ml-auto min-h-10 shrink-0 gap-1 px-2.5 md:min-h-8",
              !isCard && "text-muted-foreground",
              isAdding && "tint hover:bg-secondary dark:hover:bg-selected",
            )}
            aria-label={`Add entry to ${heading}`}
            aria-expanded={isAdding}
            onClick={() => onAddingChange(!isAdding)}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {/* Two cells beside each other on small phones have no room for the word. */}
            <span className={cn(!isCard && "@max-[21.5rem]:hidden")}>Add</span>
          </Button>
        </div>
      </div>

      {isCard ? (
        <div className="min-w-0">
          {isAdding ? (
            <div className={cn("space-y-2 px-4 py-3 md:px-6", hasEntries && "border-b")}>
              <QuickCapture
                defaultDate={month}
                filter={filter}
                placeholder={`Add an entry for ${heading}…`}
                autoFocus
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-10 md:min-h-8"
                  onClick={closeAdding}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}

          {hasEntries ? (
            <ul className="divide-y" aria-label={`${heading} entries`}>
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  // The rows carry the card's corners, because clipping it would cut focus rings.
                  className={cn(
                    "last:*:rounded-b-xl @3xl:last:*:rounded-bl-none",
                    !isAdding && "@3xl:first:*:rounded-tr-xl",
                  )}
                >
                  <EntryRow
                    entry={entry}
                    selected={entry.id === openEntryId}
                    omitMonthDate={month}
                    onSelect={(selected) => onOpenEntry(selected.id)}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function MonthEntryCount({ count, isPartial }: Readonly<{ count: number; isPartial: boolean }>) {
  if (count === 0) {
    return <p className="sr-only">{isPartial ? "Entries not loaded yet" : "No entries planned"}</p>;
  }
  return (
    <p className="ml-1 text-xs font-bold text-muted-foreground">
      <span aria-hidden="true">
        {count}
        {isPartial ? "+" : null}
      </span>
      <span className="sr-only">{formatEntryCount({ count, isPartial })}</span>
    </p>
  );
}

function ariaCurrentValue({
  isCurrent,
  isTarget,
}: Readonly<Pick<FutureLogMonthProps, "isCurrent" | "isTarget">>) {
  if (isCurrent) {
    return "date";
  }
  return isTarget ? "true" : undefined;
}

/** The outline of one year, so that the first months do not move the page much. */
function FutureLogSkeleton() {
  return (
    <div className="px-3 md:px-6">
      <output className="sr-only">Loading Future Log</output>
      <div className="@container">
        <div className="px-1 pb-2 pt-6">
          <div className="my-1.5 h-4 w-14 rounded-full bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
          <div className="surface-sheet col-span-full rounded-xl border @3xl:grid @3xl:grid-cols-[13rem_1fr]">
            <div className="flex h-11 items-center rounded-t-xl border-b bg-muted/55 pl-4 @3xl:h-auto @3xl:items-start @3xl:pt-4 @3xl:rounded-l-xl @3xl:rounded-tr-none @3xl:border-b-0 @3xl:border-r">
              <div className="h-3 w-20 rounded-full bg-muted" />
            </div>
            <div className="divide-y">
              {["w-3/5", "w-2/5", "w-1/2"].map((width) => (
                <div key={width} className="flex h-14 items-center gap-4 px-4 md:h-11 md:px-6">
                  <div className="size-3 rounded-full bg-muted" />
                  <div className={cn("h-3 rounded-full bg-muted", width)} />
                </div>
              ))}
            </div>
          </div>
          {[1, 2, 3, 4].map((cell) => (
            <div key={cell} className="surface-sheet-faint flex h-11 items-center rounded-md pl-4">
              <div className="h-3 w-16 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
