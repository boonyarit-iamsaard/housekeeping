import type { CalendarDayAppearance, CalendarDayBucket } from "@housekeeping/domain/calendar";
import { isClosedEntryStatus, isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle, Calendar, Clock, FileText, X } from "lucide-react";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import { formatFullDayHeading, formatWeekdayShort } from "./dates";

const MAX_CELL_ITEMS = 3;

export interface CalendarMonthViewProps {
  month: string;
  today: string;
  selectedDay: string;
  gridDays: readonly string[];
  byDay: ReadonlyMap<string, CalendarDayBucket<Entry>>;
  anyDayEntries: readonly Entry[];
  openEntryId: string | undefined;
  onSelectDay: (day: string) => void;
  onOpenEntry: (id: string) => void;
}

function renderEntryLeadingIcon({
  entry,
  isDeadline,
  closed,
}: Readonly<{ entry: Entry; isDeadline: boolean; closed: boolean }>) {
  if (isDeadline) {
    return (
      <AlertTriangle
        className={cn("size-3 shrink-0", closed ? "text-muted-foreground" : "text-destructive")}
        aria-label="Deadline"
      />
    );
  }
  if (entry.type === "event") {
    return <Calendar className="size-3 shrink-0 text-primary" aria-label="Event" />;
  }
  if (entry.type === "note") {
    return <FileText className="size-3 shrink-0 text-muted-foreground" aria-label="Note" />;
  }
  return null;
}

function EntryItemRow({
  entry,
  isDeadline,
  isDate,
  today,
  selected,
  compact = false,
  onSelect,
}: Readonly<{
  entry: Entry;
  isDeadline: boolean;
  isDate: boolean;
  today: string;
  selected: boolean;
  compact?: boolean;
  onSelect: () => void;
}>) {
  const closed = isClosedEntryStatus(entry.status);
  const urgentDeadline =
    isDeadline &&
    !closed &&
    isDeadlineUrgent({
      status: entry.status,
      deadline: entry.deadline,
      today,
    });

  return (
    <button
      type="button"
      data-entry-trigger={entry.id}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "flex w-full min-w-0 items-center gap-1.5 rounded text-left transition-colors",
        compact ? "px-1.5 py-0.5 text-xs" : "px-3 py-2 text-sm",
        selected && "bg-secondary/70",
        !selected &&
          entry.type === "event" &&
          !closed &&
          "bg-secondary/50 text-secondary-foreground hover:bg-secondary/70",
        !selected && (entry.type !== "event" || closed) && "hover:bg-muted",
        isDeadline && !closed && (urgentDeadline ? "text-destructive" : "text-foreground"),
      )}
    >
      {renderEntryLeadingIcon({ entry, isDeadline, closed })}

      {isDate && entry.time !== null ? (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-muted-foreground">
          {!compact ? <Clock className="size-3" /> : null}
          {entry.time}
        </span>
      ) : null}

      <span className={cn("truncate", closed && "text-muted-foreground line-through")}>
        {isDeadline ? `Deadline: ${entry.title}` : entry.title}
      </span>
    </button>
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
    return <p className="px-4 py-3 text-sm text-muted-foreground">Nothing planned</p>;
  }

  return (
    <div className="space-y-3">
      {fixed.length > 0 ? (
        <section aria-label="Fixed">
          <h4 className={cn("text-xs font-medium text-muted-foreground", headingClassName)}>
            Fixed
          </h4>
          <ul className="mt-1 space-y-1">
            {fixed.map((item) => (
              <li key={`${item.entry.id}-${item.isDeadline ? "deadline" : "date"}`}>
                <EntryItemRow
                  entry={item.entry}
                  isDeadline={item.isDeadline}
                  isDate={item.isDate}
                  today={today}
                  selected={item.entry.id === openEntryId}
                  onSelect={() => onOpenEntry(item.entry.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {planned.length > 0 ? (
        <section aria-label="Planned">
          <h4 className={cn("text-xs font-medium text-muted-foreground", headingClassName)}>
            Planned
          </h4>
          <ul className="mt-1 space-y-1">
            {planned.map((item) => (
              <li key={`${item.entry.id}-planned`}>
                <EntryItemRow
                  entry={item.entry}
                  isDeadline={false}
                  isDate={item.isDate}
                  today={today}
                  selected={item.entry.id === openEntryId}
                  onSelect={() => onOpenEntry(item.entry.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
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
  onOpenEntry,
}: Readonly<CalendarMonthViewProps>) {
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  const selectedBucket = byDay.get(selectedDay) ?? { fixed: [], planned: [] };
  const expandedBucket =
    expandedDay === null ? null : (byDay.get(expandedDay) ?? { fixed: [], planned: [] });

  return (
    <div className="flex flex-1 flex-col">
      {/* Desktop "Any day" month-precision list */}
      {anyDayEntries.length > 0 ? (
        <section
          aria-label="Any day"
          className="hidden flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-6 py-2.5 text-sm md:flex"
        >
          <span className="text-xs font-medium text-muted-foreground">Any day</span>
          <ul className="flex flex-wrap items-center gap-2">
            {anyDayEntries.map((entry) => {
              const closed = isClosedEntryStatus(entry.status);
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    data-entry-trigger={entry.id}
                    aria-current={entry.id === openEntryId ? "true" : undefined}
                    onClick={() => onOpenEntry(entry.id)}
                    className={cn(
                      "rounded-md border px-2.5 py-0.5 text-xs font-medium transition-colors hover:bg-muted",
                      entry.id === openEntryId && "border-primary bg-secondary/70",
                      closed && "text-muted-foreground line-through",
                    )}
                  >
                    {entry.title}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* Weekday headers (Monday first) */}
      <div className="grid grid-cols-7 px-2 text-center text-xs text-muted-foreground md:border-b md:px-0 md:text-left">
        {gridDays.slice(0, 7).map((date) => (
          <span key={date} className="py-1.5 font-medium md:px-2.5">
            {formatWeekdayShort(date)}
          </span>
        ))}
      </div>

      {/* Month grid */}
      <div className="grid grid-cols-7 px-2 md:flex-1 md:auto-rows-fr md:px-0">
        {gridDays.map((date) => {
          const bucket = byDay.get(date) ?? { fixed: [], planned: [] };
          const allAppearances: CalendarDayAppearance<Entry>[] = [
            ...bucket.fixed,
            ...bucket.planned,
          ];
          const visibleAppearances = allAppearances.slice(0, MAX_CELL_ITEMS);
          const visibleFixed = visibleAppearances.filter((item) => item.kind === "fixed");
          const visiblePlanned = visibleAppearances.filter((item) => item.kind === "planned");
          const hiddenCount = Math.max(0, allAppearances.length - MAX_CELL_ITEMS);
          const outside = !date.startsWith(month);
          const isToday = date === today;
          const isSelected = date === selectedDay;
          const hasActiveDeadline = bucket.fixed.some(
            (item) => item.isDeadline && !isClosedEntryStatus(item.entry.status),
          );
          const dayLabel = `${formatFullDayHeading(date)}, ${allAppearances.length} entries`;

          return (
            <div
              key={date}
              data-calendar-day={date}
              className={cn(
                "min-w-0 md:min-h-28 md:border-b md:border-r md:p-1.5",
                outside && "md:bg-card",
              )}
            >
              {/* Day button: interactive on phone, static header on desktop */}
              <button
                type="button"
                aria-label={dayLabel}
                aria-pressed={isSelected}
                onClick={() => onSelectDay(date)}
                className="flex h-12 w-full flex-col items-center justify-center gap-0.5 md:pointer-events-none md:h-auto md:items-start"
              >
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-sm md:size-6 md:text-xs",
                    outside && "text-muted-foreground",
                    isSelected &&
                      !isToday &&
                      "bg-secondary font-semibold text-secondary-foreground md:bg-transparent md:font-normal md:text-foreground",
                    isToday && "bg-primary font-semibold text-primary-foreground",
                  )}
                >
                  {Number(date.slice(8))}
                </span>
                <span
                  className={cn(
                    "size-1 rounded-full md:hidden",
                    allAppearances.length > 0 &&
                      (hasActiveDeadline ? "bg-destructive" : "bg-primary"),
                  )}
                />
              </button>

              {/* Desktop cell items (Fixed separated from Planned) */}
              <div className="hidden space-y-1 pt-1 md:block">
                {visibleFixed.length > 0 ? (
                  <ul aria-label={`${date} Fixed`} className="space-y-0.5">
                    {visibleFixed.map((item) => (
                      <li key={`${item.entry.id}-${item.isDeadline ? "deadline" : "date"}`}>
                        <EntryItemRow
                          entry={item.entry}
                          isDeadline={item.isDeadline}
                          isDate={item.isDate}
                          today={today}
                          selected={item.entry.id === openEntryId}
                          compact
                          onSelect={() => onOpenEntry(item.entry.id)}
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}

                {visibleFixed.length > 0 && visiblePlanned.length > 0 ? (
                  <div className="border-t border-dashed" />
                ) : null}

                {visiblePlanned.length > 0 ? (
                  <ul aria-label={`${date} Planned`} className="space-y-0.5">
                    {visiblePlanned.map((item) => (
                      <li key={`${item.entry.id}-planned`}>
                        <EntryItemRow
                          entry={item.entry}
                          isDeadline={false}
                          isDate={item.isDate}
                          today={today}
                          selected={item.entry.id === openEntryId}
                          compact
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
                    className="w-full rounded px-1.5 py-0.5 text-left text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    +{hiddenCount} more
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Phone selected day list + Any day */}
      <section aria-label="Selected day" className="mt-2 border-t px-4 pb-4 md:hidden">
        <h3 className="pt-4 text-sm font-semibold">{formatFullDayHeading(selectedDay)}</h3>
        <div className="pt-3">
          <DayAppearanceSections
            bucket={selectedBucket}
            today={today}
            openEntryId={openEntryId}
            onOpenEntry={onOpenEntry}
          />
        </div>

        {anyDayEntries.length > 0 ? (
          <section aria-label="Any day" className="mt-5 border-t pt-4">
            <h3 className="text-sm font-semibold">Any day</h3>
            <ul className="mt-2 space-y-1">
              {anyDayEntries.map((entry) => {
                const closed = isClosedEntryStatus(entry.status);
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      data-entry-trigger={entry.id}
                      aria-current={entry.id === openEntryId ? "true" : undefined}
                      onClick={() => onOpenEntry(entry.id)}
                      className={cn(
                        "flex w-full items-center rounded-md px-3 py-2 text-left text-sm hover:bg-muted",
                        entry.id === openEntryId && "bg-secondary/70",
                        closed && "text-muted-foreground line-through",
                      )}
                    >
                      <span className="truncate">{entry.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </section>

      {/* Desktop "+N more" full day modal */}
      <ModalOverlay
        open={expandedDay !== null}
        onClose={() => setExpandedDay(null)}
        ariaLabel={expandedDay ? formatFullDayHeading(expandedDay) : "Day entries"}
        backdropClassName="items-center justify-center p-4"
        panelClassName="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-xl border bg-background p-5 shadow-xl"
      >
        {expandedDay !== null && expandedBucket !== null ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold">{formatFullDayHeading(expandedDay)}</h3>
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
