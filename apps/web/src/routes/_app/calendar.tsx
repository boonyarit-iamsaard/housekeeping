import {
  getCalendarMonthGridDays,
  getCalendarRangeMonths,
  getCalendarWeekDays,
  organizeCalendarEntries,
} from "@housekeeping/domain/calendar";
import {
  addCalendarDays,
  addCalendarMonths,
  isValidIsoDate,
  isValidIsoMonth,
} from "@housekeeping/domain/entry";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/core/ui/cn";
import { useMediaQuery } from "@/core/ui/use-media-query";
import { CalendarMonthView } from "@/features/entries/calendar-month-view";
import { CalendarWeekView } from "@/features/entries/calendar-week-view";
import { CaptureDialog } from "@/features/entries/capture-dialog";
import {
  formatAddToDateLabel,
  formatDayRangeHeading,
  formatMonthHeading,
  getLocalToday,
} from "@/features/entries/dates";
import { useCalendarEntriesQuery } from "@/features/entries/queries";
import { useMoveCalendarEntry } from "@/features/entries/use-move-calendar-entry";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { ViewFilters } from "@/features/entries/view-filters";

const CALENDAR_MODES = { week: "Week", month: "Month" } as const;

type CalendarMode = keyof typeof CALENDAR_MODES;

export interface CalendarSearch {
  mode?: CalendarMode;
  date?: string;
  areaId?: string;
  tagId?: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateCalendarSearch(search: Record<string, unknown>): CalendarSearch {
  const result: CalendarSearch = {
    mode: undefined,
    date: undefined,
    areaId: undefined,
    tagId: undefined,
  };
  if (search.mode === "week" || search.mode === "month") {
    result.mode = search.mode;
  }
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
  const [addingTo, setAddingTo] = useState<string | null>(null);

  // The phone always gets the month and its day list.
  const isDesktop = useMediaQuery("(min-width: 48rem)");
  const mode: CalendarMode = isDesktop ? (search.mode ?? "week") : "month";

  const selectedDay =
    search.date !== undefined && isValidIsoDate(search.date) ? search.date : today;
  const month = selectedDay.slice(0, 7);
  const areaId =
    search.areaId !== undefined && UUID_PATTERN.test(search.areaId) ? search.areaId : "";
  const tagId = search.tagId !== undefined && UUID_PATTERN.test(search.tagId) ? search.tagId : "";

  const days = useMemo(
    () => (mode === "week" ? getCalendarWeekDays(selectedDay) : getCalendarMonthGridDays(month)),
    [mode, selectedDay, month],
  );
  const start = days[0] ?? `${month}-01`;
  const end = days.at(-1) ?? `${month}-28`;

  const { data, isLoading, error, refetch } = useCalendarEntriesQuery({
    start,
    end,
    today,
    areaId: areaId || undefined,
    tagId: tagId || undefined,
  });
  const { entries, pendingMoves, moveError, dismissMoveError, moveEntry } =
    useMoveCalendarEntry(data);

  const organized = useMemo(
    () =>
      entries === undefined
        ? null
        : organizeCalendarEntries(entries, {
            days,
            months: mode === "week" ? getCalendarRangeMonths(start, end) : [month],
          }),
    [entries, days, mode, start, end, month],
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

  function step(delta: -1 | 1) {
    if (mode === "week") {
      updateSearch({ date: addCalendarDays(selectedDay, delta * 7) });
      return;
    }
    const nextMonth = addCalendarMonths(month, delta);
    const nextDate = nextMonth === today.slice(0, 7) ? today : `${nextMonth}-01`;
    updateSearch({ date: nextDate });
  }

  return (
    <div
      className={cn(
        "flex flex-1 flex-col",
        // Week fills the window below the page header and scrolls inside its own board.
        mode === "week" &&
          "h-[calc(100dvh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-128",
      )}
    >
      <div className="space-y-3 border-b px-4 pb-3 pt-2 md:px-6 md:pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-semibold md:text-lg">
            {mode === "week" ? formatDayRangeHeading(start, end) : formatMonthHeading(month)}
          </h2>

          {isDesktop ? (
            <div role="group" aria-label="Calendar range" className="flex items-center gap-1">
              {(["week", "month"] as const).map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant={option === mode ? "secondary" : "ghost"}
                  size="sm"
                  aria-pressed={option === mode}
                  onClick={() => updateSearch({ mode: option })}
                >
                  {CALENDAR_MODES[option]}
                </Button>
              ))}
            </div>
          ) : null}

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-8 p-0"
              aria-label={`Previous ${mode}`}
              onClick={() => step(-1)}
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
              aria-label={`Next ${mode}`}
              onClick={() => step(1)}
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

      {moveError !== null ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 px-4 py-2 md:px-6">
          <p className="text-sm text-destructive">{moveError}</p>
          <Button type="button" variant="outline" size="sm" onClick={dismissMoveError}>
            Dismiss
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <p className="px-4 pt-4 text-sm text-muted-foreground md:px-6">Loading...</p>
      ) : null}

      {!error && organized !== null && mode === "week" ? (
        <CalendarWeekView
          today={today}
          organized={organized}
          openEntryId={openEntryId}
          pendingMoves={pendingMoves}
          onOpenEntry={openEntry}
          onAddEntry={setAddingTo}
          onMoveEntry={moveEntry}
        />
      ) : null}

      {!error && organized !== null && mode === "month" ? (
        <CalendarMonthView
          month={month}
          today={today}
          selectedDay={selectedDay}
          gridDays={days}
          byDay={organized.byDay}
          anyDayEntries={organized.byMonth.get(month) ?? []}
          openEntryId={openEntryId}
          onSelectDay={(day) => updateSearch({ date: day })}
          onOpenEntry={openEntry}
          onAddEntry={setAddingTo}
        />
      ) : null}

      {addingTo !== null ? (
        <CaptureDialog
          open
          defaultDate={addingTo}
          heading={formatAddToDateLabel(addingTo)}
          onClose={() => setAddingTo(null)}
        />
      ) : null}
    </div>
  );
}
