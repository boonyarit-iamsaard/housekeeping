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
import { ChevronLeft, ChevronRight, AlertTriangle } from "lucide-react";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/core/ui/cn";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { CalendarMonthView } from "@/features/entries/calendar-month-view";
import { CalendarWeekView } from "@/features/entries/calendar-week-view";
import { CaptureDialog } from "@/features/entries/capture-dialog";
import {
  formatAddToDateLabel,
  formatDayRangeHeading,
  formatMonthHeading,
} from "@/features/entries/dates";
import { useCalendarEntriesQuery } from "@/features/entries/queries";
import { useLocalToday } from "@/features/entries/use-local-today";
import { useMoveCalendarEntry } from "@/features/entries/use-move-calendar-entry";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { ViewFilters } from "@/features/entries/view-filters";
import type { ViewFilterSearch } from "@/features/entries/view-search";
import { validateViewFilterSearch } from "@/features/entries/view-search";

const CALENDAR_MODES = { week: "Week", month: "Month" } as const;

type CalendarMode = keyof typeof CALENDAR_MODES;

export interface CalendarSearch extends ViewFilterSearch {
  mode?: CalendarMode;
  date?: string;
}

function parseCalendarDay(value: unknown): string | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  const day = isValidIsoMonth(text) ? `${text}-01` : text;
  // Outside these years, the days around the date cannot be computed as four-digit years.
  return isValidIsoDate(day) && day >= "1000" && day < "9999" ? day : undefined;
}

function validateCalendarSearch(search: Record<string, unknown>): CalendarSearch {
  return {
    mode: search.mode === "week" || search.mode === "month" ? search.mode : undefined,
    date: parseCalendarDay(search.date),
    ...validateViewFilterSearch(search),
  };
}

export const Route = createFileRoute("/_app/calendar")({
  validateSearch: validateCalendarSearch,
  component: CalendarPage,
});

function CalendarPage() {
  const today = useLocalToday();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { openEntryId, openEntry } = useOpenEntry();
  const [addingTo, setAddingTo] = useState<string | null>(null);

  // The phone always gets the month and its day list.
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const mode: CalendarMode = isDesktop ? (search.mode ?? "week") : "month";

  const { areaId, tagId } = search;
  const selectedDay = search.date ?? today;
  const month = selectedDay.slice(0, 7);

  const days = useMemo(
    () => (mode === "week" ? getCalendarWeekDays(selectedDay) : getCalendarMonthGridDays(month)),
    [mode, selectedDay, month],
  );
  const start = days[0] ?? `${month}-01`;
  const end = days.at(-1) ?? `${month}-28`;

  const { data, isLoading, isFetching, error, refetch } = useCalendarEntriesQuery({
    start,
    end,
    today,
    areaId,
    tagId,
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
          <h2 className="mr-auto text-base font-extrabold md:text-lg">
            {mode === "week" ? formatDayRangeHeading(start, end) : formatMonthHeading(month)}
          </h2>

          {isDesktop ? (
            <div
              role="group"
              aria-label="Calendar range"
              className="surface-sheet inline-flex items-center gap-0.5 rounded-md border p-0.5"
            >
              {(["week", "month"] as const).map((option) => (
                <Button
                  key={option}
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={option === mode}
                  className={cn(
                    "min-h-7 rounded-sm px-2.5",
                    option === mode
                      ? "tint font-bold ring-1 ring-inset ring-primary/40 hover:bg-secondary dark:hover:bg-selected"
                      : "text-muted-foreground",
                  )}
                  onClick={() => updateSearch({ mode: option })}
                >
                  {CALENDAR_MODES[option]}
                </Button>
              ))}
            </div>
          ) : null}

          <div className="surface-sheet inline-flex items-center gap-0.5 rounded-md border p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-9 p-0 text-muted-foreground md:size-7"
              aria-label={`Previous ${mode}`}
              onClick={() => step(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-9 px-2.5 md:min-h-7"
              onClick={() => updateSearch({ date: undefined })}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-9 p-0 text-muted-foreground md:size-7"
              aria-label={`Next ${mode}`}
              onClick={() => step(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        <ViewFilters
          areaId={areaId ?? ""}
          tagId={tagId ?? ""}
          onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
          onTagChange={(next) => updateSearch({ tagId: next || undefined })}
        />
      </div>

      {error ? (
        <div className="mx-3 mt-3 md:mx-6">
          <Alert className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 break-words">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              <span>
                {error instanceof Error ? error.message : "Could not load Calendar entries."}
              </span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 shrink-0 text-foreground md:min-h-8"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          </Alert>
        </div>
      ) : null}

      {moveError !== null ? (
        <div className="mx-3 mt-2 md:mx-6">
          <Alert className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 break-words">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              <span>{moveError}</span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 shrink-0 text-foreground md:min-h-8"
              onClick={dismissMoveError}
            >
              Dismiss
            </Button>
          </Alert>
        </div>
      ) : null}

      {isLoading ? <CalendarSkeleton mode={mode} /> : null}

      {!error && organized !== null && mode === "week" ? (
        <CalendarWeekView
          today={today}
          selectedDay={selectedDay}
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
          filter={{ areaId, tagId }}
          heading={formatAddToDateLabel(addingTo)}
          onClose={() => setAddingTo(null)}
        />
      ) : null}
    </div>
  );
}

function CalendarSkeleton({ mode }: Readonly<{ mode: CalendarMode }>) {
  if (mode === "week") {
    return (
      <div role="status" className="min-h-0 flex-1 px-3 py-3 md:px-6">
        <span className="sr-only">Loading calendar</span>
        <div className="surface-sheet flex h-full flex-col rounded-xl border lg:flex-row">
          <div className="space-y-3 rounded-t-xl border-b bg-card p-3 lg:w-52 lg:rounded-l-xl lg:rounded-tr-none lg:border-b-0 lg:border-r">
            <div className="h-3 w-28 rounded-full bg-muted" />
            <div className="h-9 rounded-md bg-muted" />
            <div className="h-9 rounded-md bg-muted" />
          </div>
          <div className="grid flex-1 grid-cols-7 divide-x">
            {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((key) => (
              <div key={key} className="flex flex-col">
                <div className="flex items-center gap-1.5 border-b p-2">
                  <div className="size-7 rounded-full bg-muted" />
                  <div className="h-3 w-7 rounded-full bg-muted" />
                </div>
                <div className="min-h-24 space-y-2 border-b bg-folder-fixed/15 p-2 dark:bg-folder-fixed/10">
                  <div className="h-8 rounded-md bg-muted/80" />
                </div>
                <div className="flex-1 space-y-2 p-2">
                  <div className="h-8 rounded-md bg-muted/70" />
                  <div className="h-8 rounded-md bg-muted/50" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div role="status" className="flex flex-1 flex-col px-3 py-3 md:px-6">
      <span className="sr-only">Loading calendar</span>
      <div className="surface-sheet mb-3 hidden h-12 items-center gap-3 rounded-xl border px-4 md:flex">
        <div className="h-3 w-14 rounded-full bg-muted" />
        <div className="h-6 w-28 rounded-md bg-muted" />
        <div className="h-6 w-24 rounded-md bg-muted" />
      </div>
      <div className="surface-sheet hidden flex-1 flex-col rounded-xl border md:flex">
        <div className="grid grid-cols-7 rounded-t-xl border-b bg-card px-2 py-2.5">
          {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((key) => (
            <div key={key} className="h-3 w-8 rounded-full bg-muted" />
          ))}
        </div>
        <div className="grid flex-1 grid-cols-7 grid-rows-5">
          {Array.from({ length: 35 }, (_, index) => (
            <div
              key={index}
              className="min-h-28 space-y-2 border-b border-r p-2 [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0"
            >
              <div className="size-6 rounded-full bg-muted" />
              {index % 4 === 1 ? <div className="h-4 w-4/5 rounded bg-muted" /> : null}
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-4 md:hidden">
        <div className="surface-sheet h-72 rounded-xl border p-3">
          <div className="grid grid-cols-7 gap-3 pt-2">
            {Array.from({ length: 35 }, (_, index) => (
              <div key={index} className="mx-auto size-7 rounded-full bg-muted" />
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-5 w-40 rounded-full bg-muted" />
          <div className="surface-sheet h-20 rounded-xl border p-3" />
        </div>
      </div>
    </div>
  );
}
