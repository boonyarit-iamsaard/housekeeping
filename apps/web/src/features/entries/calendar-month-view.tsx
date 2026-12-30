import type { CalendarDayAppearance, CalendarDayBucket } from "@housekeeping/domain/calendar";
import { isClosedEntryStatus } from "@housekeeping/domain/entry";
import { X } from "lucide-react";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { CalendarAddButton } from "./calendar-add-button";
import { CalendarEntryButton } from "./calendar-entry-button";
import { CALENDAR_ANY_DAY_HEADING_CLASS, formatCalendarDayLabel } from "./calendar-helpers";
import { formatFullDayHeading, formatWeekdayShort } from "./dates";

const MAX_CELL_ENTRIES = 3;

export interface CalendarMonthViewProps {
  month: string;
  today: string;
  selectedDay: string;
  gridDays: readonly string[];
  byDay: ReadonlyMap<string, CalendarDayBucket<Entry>>;
  anyDayEntries: readonly Entry[];
  openEntryId: string | undefined;
  onSelectDay: (day: string) => void;
  onAddEntry: (date: string) => void;
  onOpenEntry: (id: string) => void;
}

function AnyDayEntryList({
  entries,
  today,
  openEntryId,
  variant,
  onOpenEntry,
}: Readonly<{
  entries: readonly Entry[];
  today: string;
  openEntryId: string | undefined;
  variant: "desktop" | "phone";
  onOpenEntry: (id: string) => void;
}>) {
  if (entries.length === 0) {
    return (
      <p
        className={
          variant === "desktop"
            ? "text-xs text-muted-foreground"
            : "px-4 py-3 text-sm text-muted-foreground"
        }
      >
        Nothing planned
      </p>
    );
  }

  return (
    <ul
      className={
        variant === "desktop"
          ? "flex flex-wrap items-center gap-2"
          : "surface-sheet mt-2 divide-y rounded-xl border"
      }
    >
      {entries.map((entry) => (
        <li
          key={entry.id}
          className={variant === "phone" ? "first:rounded-t-xl last:rounded-b-xl" : undefined}
        >
          <CalendarEntryButton
            appearance={{ entry, kind: "planned", isDeadline: false, isDate: false }}
            today={today}
            selected={entry.id === openEntryId}
            variant={variant === "desktop" ? "chip" : "list"}
            onSelect={() => onOpenEntry(entry.id)}
          />
        </li>
      ))}
    </ul>
  );
}

function DayAppearanceSections({
  bucket,
  today,
  openEntryId,
  onOpenEntry,
  headingClassName,
}: Readonly<{
  bucket: CalendarDayBucket<Entry>;
  today: string;
  openEntryId: string | undefined;
  onOpenEntry: (id: string) => void;
  headingClassName?: string;
}>) {
  const { fixed, planned } = bucket;
  if (fixed.length === 0 && planned.length === 0) {
    return (
      <p className="surface-sheet rounded-xl border px-4 py-4 text-sm text-muted-foreground">
        Nothing planned
      </p>
    );
  }

  const sections = [
    { label: "Fixed", color: "bg-folder-fixed", items: fixed },
    { label: "Planned", color: "bg-folder-planned", items: planned },
  ].filter((section) => section.items.length > 0);

  return (
    <div className="space-y-3">
      {sections.map(({ label, color, items }) => (
        <section key={label} aria-label={label}>
          <h4
            className={cn(
              "inline-flex items-center gap-2 rounded-t-lg px-3.5 pt-1 pb-0.5 text-sm font-bold text-folder-foreground",
              color,
              headingClassName,
            )}
          >
            <span>{label}</span>
            <span>{items.length}</span>
          </h4>
          <div className={cn("rounded-xl rounded-tl-none p-1", color)}>
            <ul className="surface-sheet divide-y rounded-md">
              {items.map((item) => (
                <li
                  key={`${item.entry.id}-${item.isDeadline ? "deadline" : item.kind}`}
                  className="first:rounded-t-md last:rounded-b-md"
                >
                  <CalendarEntryButton
                    appearance={item}
                    today={today}
                    selected={item.entry.id === openEntryId}
                    onSelect={() => onOpenEntry(item.entry.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}

export function CalendarMonthView({
  month,
  today,
  selectedDay,
  gridDays,
  byDay,
  anyDayEntries,
  openEntryId,
  onSelectDay,
  onAddEntry,
  onOpenEntry,
}: Readonly<CalendarMonthViewProps>) {
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  const selectedBucket = byDay.get(selectedDay) ?? { fixed: [], planned: [] };
  const expandedBucket =
    expandedDay === null ? null : (byDay.get(expandedDay) ?? { fixed: [], planned: [] });

  return (
    <div className="flex flex-1 flex-col">
      {/* Desktop "Any day" month-precision list */}
      <section
        aria-label="Any day"
        className="surface-sheet mx-3 mt-3 hidden flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-xl border px-4 py-2.5 text-sm md:mx-6 md:flex"
      >
        <h3 className={CALENDAR_ANY_DAY_HEADING_CLASS}>Any day</h3>
        <AnyDayEntryList
          entries={anyDayEntries}
          today={today}
          openEntryId={openEntryId}
          variant="desktop"
          onOpenEntry={onOpenEntry}
        />
        <CalendarAddButton date={month} onAdd={onAddEntry} className="ml-auto" />
      </section>

      {/* Month card: weekday headers (Monday first) + grid */}
      <div className="surface-sheet mx-3 my-3 rounded-xl border p-2 md:mx-6 md:flex md:flex-1 md:flex-col md:p-0">
        <div className="grid grid-cols-7 text-center text-xs text-muted-foreground md:rounded-t-xl md:border-b md:bg-card md:text-left">
          {gridDays.slice(0, 7).map((date) => (
            <span key={date} className="py-1.5 font-bold md:px-2.5 md:py-2">
              {formatWeekdayShort(date)}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 md:flex-1 lg:auto-rows-fr">
          {gridDays.map((date, index) => {
            const bucket = byDay.get(date) ?? { fixed: [], planned: [] };
            const allAppearances: CalendarDayAppearance<Entry>[] = [
              ...bucket.fixed,
              ...bucket.planned,
            ];
            const visibleAppearances = allAppearances.slice(0, MAX_CELL_ENTRIES);
            const visibleFixed = visibleAppearances.filter((item) => item.kind === "fixed");
            const visiblePlanned = visibleAppearances.filter((item) => item.kind === "planned");
            const hiddenCount = Math.max(0, allAppearances.length - MAX_CELL_ENTRIES);
            const outside = !date.startsWith(month);
            const isToday = date === today;
            const isSelected = date === selectedDay;
            const isLastRow = index >= gridDays.length - 7;
            const activeDeadlineCount = bucket.fixed.filter(
              (item) => item.isDeadline && !isClosedEntryStatus(item.entry.status),
            ).length;
            const hasActiveDeadline = activeDeadlineCount > 0;
            const hasOtherEntry =
              bucket.planned.length > 0 ||
              bucket.fixed.some(
                (item) => !item.isDeadline || isClosedEntryStatus(item.entry.status),
              );
            const dayLabel = formatCalendarDayLabel({
              dateHeading: formatFullDayHeading(date),
              entryCount: allAppearances.length,
              activeDeadlineCount,
            });

            return (
              <div
                key={date}
                data-calendar-day={date}
                className={cn(
                  "group relative min-w-0 md:min-h-28 md:border-b md:border-r md:p-1 lg:p-1.5 md:[&:nth-child(7n)]:border-r-0",
                  isLastRow && "md:border-b-0",
                  isLastRow && index === gridDays.length - 7 && "md:rounded-bl-xl",
                  isLastRow && index === gridDays.length - 1 && "md:rounded-br-xl",
                  outside && "md:bg-muted/50 md:dark:bg-card",
                )}
              >
                {/* Interactive button on phone; static header on desktop so there are no dead focus stops. */}
                {isDesktop ? (
                  <div
                    aria-label={dayLabel}
                    aria-current={isToday ? "date" : undefined}
                    className="flex flex-col items-start gap-0.5"
                  >
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full text-xs font-bold",
                        outside && !isToday && !isSelected && "text-muted-foreground",
                        isSelected && !isToday && "tint",
                        isToday && "bg-primary text-primary-foreground",
                      )}
                    >
                      {Number(date.slice(8))}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={dayLabel}
                    aria-pressed={isSelected}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => onSelectDay(date)}
                    className="flex h-12 w-full flex-col items-center justify-center gap-0.5"
                  >
                    <span
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full text-sm font-bold",
                        outside && !isToday && !isSelected && "text-muted-foreground",
                        isSelected && !isToday && "tint",
                        isToday && "bg-primary text-primary-foreground",
                      )}
                    >
                      {Number(date.slice(8))}
                    </span>
                    <span className="flex h-1.5 items-center gap-0.5">
                      {hasActiveDeadline ? (
                        <span className="size-1.5 rounded-full bg-destructive" />
                      ) : null}
                      {hasOtherEntry ? <span className="size-1.5 rounded-full bg-primary" /> : null}
                    </span>
                  </button>
                )}

                {/* Shown on hover or focus so busy months stay calm; touch screens always see it. */}
                <CalendarAddButton
                  date={date}
                  onAdd={onAddEntry}
                  className="absolute right-1 top-1 hidden opacity-0 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 md:inline-flex"
                />

                {/* Desktop cell entries (Fixed separated from Planned) */}
                <div className="@container hidden space-y-1 pt-1 md:block">
                  {visibleFixed.length > 0 ? (
                    <ul aria-label={`${date} Fixed`} className="space-y-0.5">
                      {visibleFixed.map((item) => (
                        <li key={`${item.entry.id}-${item.isDeadline ? "deadline" : "date"}`}>
                          <CalendarEntryButton
                            appearance={item}
                            today={today}
                            selected={item.entry.id === openEntryId}
                            variant="cell"
                            onSelect={() => onOpenEntry(item.entry.id)}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {visibleFixed.length > 0 && visiblePlanned.length > 0 ? (
                    <div className="border-t border-dashed border-border" />
                  ) : null}

                  {visiblePlanned.length > 0 ? (
                    <ul aria-label={`${date} Planned`} className="space-y-0.5">
                      {visiblePlanned.map((item) => (
                        <li key={`${item.entry.id}-planned`}>
                          <CalendarEntryButton
                            appearance={item}
                            today={today}
                            selected={item.entry.id === openEntryId}
                            variant="cell"
                            onSelect={() => onOpenEntry(item.entry.id)}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {hiddenCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setExpandedDay(date)}
                      className="w-full rounded px-1.5 py-0.5 text-left text-xs font-bold text-primary hover:bg-muted"
                    >
                      +{hiddenCount} more
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <ul
          aria-label="Dot legend"
          className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t pt-2 text-xs text-muted-foreground md:hidden"
        >
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-destructive" />
            <span>Deadline</span>
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />
            <span>Entry</span>
          </li>
        </ul>
      </div>

      {/* Phone selected day list + Any day */}
      <section aria-label="Selected day" className="px-3 pb-4 md:hidden">
        {/* Beside the headings, clear of the floating capture button on the right. */}
        <div className="flex items-center gap-1 pt-1">
          <h3 className="pl-1 text-base font-extrabold">{formatFullDayHeading(selectedDay)}</h3>
          <CalendarAddButton date={selectedDay} onAdd={onAddEntry} className="size-11" />
        </div>
        <div className="pt-1">
          <DayAppearanceSections
            bucket={selectedBucket}
            today={today}
            openEntryId={openEntryId}
            onOpenEntry={onOpenEntry}
          />
        </div>

        <section aria-label="Any day" className="mt-5 border-t pt-4">
          <div className="flex items-center gap-1">
            <h3 className={cn("pl-1", CALENDAR_ANY_DAY_HEADING_CLASS)}>Any day</h3>
            <CalendarAddButton date={month} onAdd={onAddEntry} className="size-11" />
          </div>
          <AnyDayEntryList
            entries={anyDayEntries}
            today={today}
            openEntryId={openEntryId}
            variant="phone"
            onOpenEntry={onOpenEntry}
          />
        </section>
      </section>

      {/* Desktop "+N more" full day modal */}
      <ModalOverlay
        open={expandedDay !== null}
        onClose={() => setExpandedDay(null)}
        ariaLabel={expandedDay ? formatFullDayHeading(expandedDay) : "Day entries"}
        backdropClassName="items-center justify-center p-4"
        panelClassName="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-xl border surface-sheet p-5 shadow-xl"
      >
        {expandedDay !== null && expandedBucket !== null ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold">{formatFullDayHeading(expandedDay)}</h3>
              <button
                type="button"
                aria-label="Close day details"
                onClick={() => setExpandedDay(null)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <DayAppearanceSections
              bucket={expandedBucket}
              today={today}
              openEntryId={openEntryId}
              onOpenEntry={(id) => {
                setExpandedDay(null);
                onOpenEntry(id);
              }}
            />
          </div>
        ) : null}
      </ModalOverlay>
    </div>
  );
}
