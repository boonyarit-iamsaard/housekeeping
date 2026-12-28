import { buildFutureLogMonths, isValidIsoMonth } from "@housekeeping/domain/entry";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { useEscapeLayer } from "@/core/ui/escape-stack";
import { formatMonthHeading, getLocalToday } from "@/features/entries/dates";
import { EntryRow } from "@/features/entries/entry-row";
import { LoadMoreButton } from "@/features/entries/load-more-button";
import { useFutureLogEntriesQuery } from "@/features/entries/queries";
import { QuickCapture } from "@/features/entries/quick-capture";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { ViewFilters } from "@/features/entries/view-filters";
import type { ViewFilterSearch } from "@/features/entries/view-search";
import { validateViewFilterSearch } from "@/features/entries/view-search";
import { ViewStatus } from "@/features/entries/view-status";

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

function FutureLogPage() {
  const today = getLocalToday();
  const [includeClosed, setIncludeClosed] = useState(false);
  const { month: targetMonth, areaId, tagId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [addingMonth, setAddingMonth] = useState<string | null>(null);
  const { openEntryId, openEntry } = useOpenEntry();

  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useFutureLogEntriesQuery({
      today,
      includeClosed,
      areaId,
      tagId,
    });

  function updateSearch(patch: Readonly<ViewFilterSearch>) {
    void navigate({ search: (prev) => ({ ...prev, ...patch }) });
  }

  useEscapeLayer(addingMonth !== null, () => setAddingMonth(null));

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

  function handleJumpToYear(year: string) {
    document.getElementById(`future-log-year-${year}`)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }

  return (
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Upcoming months and future years, ordered chronologically.
          </p>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeClosed}
              onChange={(event) => setIncludeClosed(event.target.checked)}
              className="size-4 accent-primary"
            />
            <span>Show Done &amp; Dropped</span>
          </label>
        </div>

        {yearGroups.length > 0 ? (
          <nav aria-label="Jump to year" className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">Jump to year</span>
            {yearGroups.map(({ year }) => (
              <Button
                key={year}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleJumpToYear(year)}
              >
                {year}
              </Button>
            ))}
          </nav>
        ) : null}

        <ViewFilters
          areaId={areaId ?? ""}
          tagId={tagId ?? ""}
          onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
          onTagChange={(next) => updateSearch({ tagId: next || undefined })}
        />
      </div>

      <ViewStatus
        error={error}
        errorFallback="Could not load Future Log entries."
        isLoading={isLoading}
      />

      {data !== undefined ? (
        <div className="pb-4">
          {yearGroups.map(({ year, months }) => (
            <div key={year} id={`future-log-year-${year}`} data-year={year}>
              <h2 className="border-b bg-card px-4 py-2 text-sm font-extrabold text-muted-foreground md:px-6">
                {year}
              </h2>

              {months.map((month) => {
                const heading = formatMonthHeading(month);
                const monthEntries = entriesByMonth.get(month) ?? [];
                const isAdding = addingMonth === month;

                return (
                  <section
                    key={month}
                    aria-labelledby={`month-heading-${month}`}
                    data-month={month}
                    className="border-b xl:grid xl:grid-cols-[14rem_1fr]"
                  >
                    <div className="flex items-center justify-between gap-2 self-start px-4 py-1.5 md:px-6 xl:pr-2">
                      <h3
                        id={`month-heading-${month}`}
                        tabIndex={-1}
                        // Late months cannot scroll all the way up, so the chosen one is marked too.
                        aria-current={month === targetMonth ? "true" : undefined}
                        className={cn(
                          "rounded-sm text-sm font-extrabold",
                          month === targetMonth && "tint -mx-2 px-2 py-0.5",
                        )}
                      >
                        {heading}
                      </h3>

                      <Button
                        type="button"
                        variant={isAdding ? "secondary" : "ghost"}
                        size="sm"
                        aria-label={`Add entry to ${heading}`}
                        aria-expanded={isAdding}
                        onClick={() => setAddingMonth(isAdding ? null : month)}
                      >
                        <Plus className="size-4" />
                        Add
                      </Button>
                    </div>

                    <div className="min-w-0">
                      {isAdding ? (
                        <div className="space-y-2 px-4 py-3 md:px-6">
                          <QuickCapture
                            key={month}
                            defaultDate={month}
                            filter={{ areaId, tagId }}
                            placeholder={`Add an entry for ${heading}...`}
                            autoFocus
                          />
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setAddingMonth(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      {monthEntries.length > 0 ? (
                        <ul className="divide-y" aria-label={`${heading} entries`}>
                          {monthEntries.map((entry) => (
                            <li key={entry.id}>
                              <EntryRow
                                entry={entry}
                                selected={entry.id === openEntryId}
                                onSelect={(selected) => openEntry(selected.id)}
                              />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {monthEntries.length === 0 && !isAdding ? (
                        <p className="px-4 pb-3 text-sm text-muted-foreground md:px-6 xl:py-2.5">
                          No entries planned.
                        </p>
                      ) : null}
                    </div>
                  </section>
                );
              })}
            </div>
          ))}

          {hasNextPage ? (
            <div className="space-y-2 pt-4">
              <p className="text-center text-xs text-muted-foreground">
                More upcoming entries exist — load more to see later months.
              </p>
              <LoadMoreButton isLoading={isFetchingNextPage} onLoadMore={() => fetchNextPage()} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
