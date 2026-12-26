import { buildFutureLogMonths } from "@housekeeping/domain/entry";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/core/api/generated/types.gen";
import { useEscapeLayer } from "@/core/ui/escape-stack";
import { formatMonthHeading, getLocalToday } from "@/features/entries/dates";
import { EntryDetailSheet } from "@/features/entries/entry-detail-sheet";
import { EntryRow } from "@/features/entries/entry-row";
import { LoadMoreButton } from "@/features/entries/load-more-button";
import { useFutureLogEntriesQuery } from "@/features/entries/queries";
import { QuickCapture } from "@/features/entries/quick-capture";
import { ViewFilters } from "@/features/entries/view-filters";

export const Route = createFileRoute("/_app/future-log")({
  component: FutureLogPage,
});

function FutureLogPage() {
  const today = getLocalToday();
  const [includeClosed, setIncludeClosed] = useState(false);
  const [areaId, setAreaId] = useState("");
  const [tagId, setTagId] = useState("");
  const [addingMonth, setAddingMonth] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  const {
    data: entries = [],
    isLoading,
    isSuccess,
    error,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useFutureLogEntriesQuery({
    today,
    includeClosed,
    areaId: areaId || undefined,
    tagId: tagId || undefined,
  });

  useEscapeLayer(addingMonth !== null, () => setAddingMonth(null));

  const { entriesByMonth, yearGroups } = useMemo(() => {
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
  }, [today, entries]);

  function handleJumpToYear(year: string) {
    document
      .getElementById(`future-log-year-${year}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">Future Log</h1>
            <p className="text-sm text-muted-foreground">
              Upcoming months and future years, ordered chronologically.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm">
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
            <span className="mr-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Jump to year
            </span>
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
          areaId={areaId}
          tagId={tagId}
          onAreaChange={setAreaId}
          onTagChange={setTagId}
        />
      </header>

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load Future Log entries."}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}

      {isSuccess || isFetchNextPageError ? (
        <div className="space-y-10">
          {yearGroups.map(({ year, months }) => (
            <div
              key={year}
              id={`future-log-year-${year}`}
              data-year={year}
              className="scroll-mt-6 space-y-6"
            >
              <div className="border-b border-border pb-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {year}
                </h2>
              </div>

              {months.map((month) => {
                const heading = formatMonthHeading(month);
                const monthEntries = entriesByMonth.get(month) ?? [];
                const isAdding = addingMonth === month;

                return (
                  <section
                    key={month}
                    aria-labelledby={`month-heading-${month}`}
                    data-month={month}
                    className="space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 id={`month-heading-${month}`} className="text-base font-semibold">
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

                    {isAdding ? (
                      <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                        <QuickCapture
                          key={month}
                          defaultDate={month}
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
                      <ul className="space-y-2" aria-label={`${heading} entries`}>
                        {monthEntries.map((entry) => (
                          <li key={entry.id}>
                            <EntryRow entry={entry} onSelect={setSelectedEntry} />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {monthEntries.length === 0 && !isAdding ? (
                      <p className="text-xs text-muted-foreground">No entries planned.</p>
                    ) : null}
                  </section>
                );
              })}
            </div>
          ))}

          {hasNextPage ? (
            <div className="space-y-2">
              <p className="text-center text-xs text-muted-foreground">
                More upcoming entries exist — load more to see later months.
              </p>
              <LoadMoreButton isLoading={isFetchingNextPage} onLoadMore={() => fetchNextPage()} />
            </div>
          ) : null}
        </div>
      ) : null}

      <EntryDetailSheet entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
