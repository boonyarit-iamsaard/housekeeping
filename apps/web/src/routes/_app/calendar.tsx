import { getCalendarMonthGridDays, organizeCalendarEntries } from "@housekeeping/domain/calendar";
import { addCalendarMonths, isValidIsoDate, isValidIsoMonth } from "@housekeeping/domain/entry";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { CalendarMonthView } from "@/features/entries/calendar-month-view";
import { formatMonthHeading, getLocalToday } from "@/features/entries/dates";
import { useCalendarEntriesQuery } from "@/features/entries/queries";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { ViewFilters } from "@/features/entries/view-filters";

export interface CalendarSearch {
  date?: string;
  areaId?: string;
  tagId?: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateCalendarSearch(search: Record<string, unknown>): CalendarSearch {
  const result: CalendarSearch = {
    date: undefined,
    areaId: undefined,
    tagId: undefined,
  };
  if (typeof search.date === "string") {
    const trimmed = search.date.trim();
    if (isValidIsoDate(trimmed)) {
      result.date = trimmed;
    } else if (isValidIsoMonth(trimmed)) {
      result.date = `${trimmed}-01`;
    }
  }
  if (typeof search.areaId === "string" && UUID_PATTERN.test(search.areaId.trim())) {
    result.areaId = search.areaId.trim();
  }
  if (typeof search.tagId === "string" && UUID_PATTERN.test(search.tagId.trim())) {
    result.tagId = search.tagId.trim();
  }
  return result;
}

export const Route = createFileRoute("/_app/calendar")({
  validateSearch: validateCalendarSearch,
  component: CalendarPage,
});

function CalendarPage() {
  const today = getLocalToday();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { openEntryId, openEntry } = useOpenEntry();

  const selectedDay =
    search.date !== undefined && isValidIsoDate(search.date) ? search.date : today;
  const month = selectedDay.slice(0, 7);
  const areaId =
    search.areaId !== undefined && UUID_PATTERN.test(search.areaId) ? search.areaId : "";
  const tagId = search.tagId !== undefined && UUID_PATTERN.test(search.tagId) ? search.tagId : "";

  const gridDays = useMemo(() => getCalendarMonthGridDays(month), [month]);
  const start = gridDays[0] ?? `${month}-01`;
  const end = gridDays.at(-1) ?? `${month}-28`;

  const { data, isLoading, error, refetch } = useCalendarEntriesQuery({
    start,
    end,
    today,
    areaId: areaId || undefined,
    tagId: tagId || undefined,
  });

  const organized = useMemo(
    () =>
      data === undefined
        ? null
        : organizeCalendarEntries(data, { days: gridDays, months: [month] }),
    [data, gridDays, month],
  );

  function updateSearch(patch: Readonly<Partial<CalendarSearch>>) {
    void navigate({
      to: "/calendar",
      search: (prev) => ({
        ...prev,
        ...patch,
      }),
    });
  }

  function stepMonth(delta: -1 | 1) {
    const nextMonth = addCalendarMonths(month, delta);
    const nextDate = nextMonth === today.slice(0, 7) ? today : `${nextMonth}-01`;
    updateSearch({ date: nextDate });
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="space-y-3 border-b px-4 pb-3 pt-2 md:px-6 md:pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-semibold md:text-lg">
            {formatMonthHeading(month)}
          </h2>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-8 p-0"
              aria-label="Previous month"
              onClick={() => stepMonth(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => updateSearch({ date: undefined })}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-8 p-0"
              aria-label="Next month"
              onClick={() => stepMonth(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        <ViewFilters
          areaId={areaId}
          tagId={tagId}
          onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
          onTagChange={(next) => updateSearch({ tagId: next || undefined })}
        />
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 px-4 pt-4 md:px-6">
          <p className="text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load Calendar entries."}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <p className="px-4 pt-4 text-sm text-muted-foreground md:px-6">Loading...</p>
      ) : null}

      {!error && organized !== null ? (
        <CalendarMonthView
          month={month}
          today={today}
          selectedDay={selectedDay}
          gridDays={gridDays}
          byDay={organized.byDay}
          anyDayEntries={organized.byMonth.get(month) ?? []}
          openEntryId={openEntryId}
          onSelectDay={(day) => updateSearch({ date: day })}
          onOpenEntry={openEntry}
        />
      ) : null}
    </div>
  );
}
