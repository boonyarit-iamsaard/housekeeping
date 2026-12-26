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

  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useFutureLogEntriesQuery({
      today,
      includeClosed,
      areaId: areaId || undefined,
      tagId: tagId || undefined,
    });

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
          areaId={areaId}
          tagId={tagId}
          onAreaChange={setAreaId}
          onTagChange={setTagId}
        />
      </div>

      {error ? (
        <p className="px-4 pt-4 text-sm text-destructive md:px-6">
          {error instanceof Error ? error.message : "Could not load Future Log entries."}
        </p>
      ) : null}

      {isLoading ? (
        <p className="px-4 pt-4 text-sm text-muted-foreground md:px-6">Loading...</p>
      ) : null}

      {data !== undefined ? (
        <div className="pb-4">
          {yearGroups.map(({ year, months }) => (
            <div key={year} id={`future-log-year-${year}`} data-year={year}>
              <h2 className="border-b bg-card px-4 py-2 text-sm font-semibold text-muted-foreground md:px-6">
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
                    className="border-b md:grid md:grid-cols-[14rem_1fr]"
                  >
                    <div className="flex items-center justify-between gap-2 self-start px-4 py-1.5 md:pl-6 md:pr-2">
                      <h3 id={`month-heading-${month}`} className="text-sm font-semibold">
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
                        <ul
                          className="[&>li:last-child>div]:border-b-0"
                          aria-label={`${heading} entries`}
                        >
                          {monthEntries.map((entry) => (
                            <li key={entry.id}>
                              <EntryRow entry={entry} onSelect={setSelectedEntry} />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {monthEntries.length === 0 && !isAdding ? (
                        <p className="px-4 pb-3 text-sm text-muted-foreground md:px-6 md:py-2.5">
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

      <EntryDetailSheet entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
