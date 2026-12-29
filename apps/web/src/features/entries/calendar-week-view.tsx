import type {
  CalendarDayAppearance,
  OrganizedCalendarEntries,
} from "@housekeeping/domain/calendar";
import { canDragCalendarEntry, canDropCalendarEntry } from "@housekeeping/domain/calendar";
import type { DragEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { CalendarAddButton } from "./calendar-add-button";
import { CalendarEntryButton } from "./calendar-entry-button";
import { CALENDAR_ANY_DAY_HEADING_CLASS, getHorizontalScrollEdges } from "./calendar-helpers";
import { formatFullDayHeading, formatMonthHeading, formatWeekdayShort } from "./dates";

export interface CalendarWeekViewProps {
  today: string;
  selectedDay: string;
  organized: OrganizedCalendarEntries<Entry>;
  openEntryId: string | undefined;
  /** Entries whose move is still being saved; they wait before moving again. */
  pendingMoves: ReadonlyMap<string, string>;
  onOpenEntry: (id: string) => void;
  onAddEntry: (date: string) => void;
  onMoveEntry: (entry: Entry, date: string) => void;
}

const DROP_TARGET_CLASS =
  "data-[drop=allowed]:outline-2 data-[drop=allowed]:-outline-offset-2 data-[drop=allowed]:outline-dashed data-[drop=allowed]:outline-primary/50 data-[drop=refused]:opacity-50 data-over:bg-selected";

/** On a tablet the board is wider than the window, so late-week days can start out of sight. */
function revealHeading(heading: HTMLElement | null) {
  heading?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function CalendarWeekView({
  today,
  selectedDay,
  organized,
  openEntryId,
  pendingMoves,
  onOpenEntry,
  onAddEntry,
  onMoveEntry,
}: Readonly<CalendarWeekViewProps>) {
  const [dragged, setDragged] = useState<Entry | null>(null);
  const [overTarget, setOverTarget] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false });

  const updateScrollEdges = useCallback(() => {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    const next = getHorizontalScrollEdges({
      scrollLeft: node.scrollLeft,
      scrollWidth: node.scrollWidth,
      clientWidth: node.clientWidth,
    });
    setScrollEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    updateScrollEdges();
    const observer = new ResizeObserver(updateScrollEdges);
    observer.observe(node);
    if (node.firstElementChild) {
      observer.observe(node.firstElementChild);
    }
    return () => observer.disconnect();
  }, [updateScrollEdges, organized]);

  function endDrag() {
    setDragged(null);
    setOverTarget(null);
  }

  /** `target` is a day or a month, in the same form as an entry's Date. */
  function dropTargetProps(target: string) {
    if (dragged === null || target === dragged.date) {
      return {};
    }
    if (!canDropCalendarEntry({ entry: dragged, target, today })) {
      return { "data-drop": "refused" };
    }
    return {
      "data-drop": "allowed",
      "data-over": overTarget === target ? "" : undefined,
      onDragOver: (event: DragEvent) => {
        event.preventDefault();
        setOverTarget(target);
      },
      onDragLeave: (event: DragEvent) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setOverTarget(null);
        }
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        // The moved card unmounts at once, so its own dragend may never arrive.
        endDrag();
        onMoveEntry(dragged, target);
      },
    };
  }

  function renderCard(
    appearance: Readonly<
      Pick<CalendarDayAppearance<Entry>, "entry" | "kind" | "isDeadline" | "isDate">
    >,
  ) {
    const { entry } = appearance;
    const draggable =
      appearance.isDate && canDragCalendarEntry(entry) && !pendingMoves.has(entry.id);
    return (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- dragging is a shortcut; the entry's date field moves it too
      <li
        key={entry.id}
        draggable={draggable}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          setDragged(entry);
        }}
        onDragEnd={endDrag}
        className={cn(draggable && "[&_button]:cursor-grab")}
      >
        <CalendarEntryButton
          appearance={appearance}
          today={today}
          selected={entry.id === openEntryId}
          variant="card"
          onSelect={() => onOpenEntry(entry.id)}
        />
      </li>
    );
  }

  return (
    <div className="@container min-h-0 flex-1 px-3 py-3 md:px-6">
      {/* The month lists sit beside the days, or above them when docked details take the width. */}
      <div className="surface-sheet flex h-full flex-col rounded-xl border @4xl:flex-row">
        <div className="flex max-h-44 shrink-0 gap-4 overflow-y-auto rounded-t-xl border-b bg-card p-3 @4xl:max-h-none @4xl:w-52 @4xl:flex-col @4xl:rounded-l-xl @4xl:rounded-tr-none @4xl:border-b-0 @4xl:border-r">
          {[...organized.byMonth].map(([month, entries]) => {
            const heading = `Any day in ${formatMonthHeading(month)}`;
            return (
              <section
                key={month}
                aria-label={heading}
                {...dropTargetProps(month)}
                className={cn(
                  "min-w-0 flex-1 space-y-2 rounded-md @4xl:min-h-40 @4xl:flex-none",
                  DROP_TARGET_CLASS,
                  "data-[drop=allowed]:outline-offset-4",
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <h3 className={CALENDAR_ANY_DAY_HEADING_CLASS}>{heading}</h3>
                  <CalendarAddButton date={month} onAdd={onAddEntry} />
                </div>
                {entries.length > 0 ? (
                  <ul className="space-y-1.5">
                    {entries.map((entry) =>
                      renderCard({ entry, kind: "planned", isDeadline: false, isDate: true }),
                    )}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">Nothing planned</p>
                )}
              </section>
            );
          })}
        </div>

        {/* Scroll padding keeps a focused entry clear of the sticky day headings. */}
        <div className="relative flex min-h-0 min-w-0 flex-1">
          <div
            ref={scrollRef}
            onScroll={updateScrollEdges}
            className="min-h-0 min-w-0 flex-1 scroll-pt-12 overflow-auto rounded-b-xl @4xl:rounded-r-xl @4xl:rounded-bl-none"
          >
            <div className="grid min-h-full min-w-[38.5rem] grid-cols-7 grid-rows-[auto_auto_auto_auto_1fr]">
              {[...organized.byDay].map(([day, { fixed, planned }], index) => (
                <div
                  key={day}
                  data-calendar-day={day}
                  style={{ gridColumn: index + 1 }}
                  {...dropTargetProps(day)}
                  className={cn(
                    "row-span-full grid min-w-0 grid-cols-1 grid-rows-subgrid border-r last-of-type:border-r-0",
                    DROP_TARGET_CLASS,
                  )}
                >
                  <div
                    ref={day === selectedDay ? revealHeading : undefined}
                    className={cn(
                      "sticky top-0 z-10 flex items-center justify-between border-b bg-background py-1.5 pl-2 pr-1",
                      day === today && "bg-selected/50",
                    )}
                  >
                    <h3
                      aria-label={formatFullDayHeading(day)}
                      aria-current={day === today ? "date" : undefined}
                      className="flex items-center gap-1.5"
                    >
                      <span
                        className={cn(
                          "flex size-7 items-center justify-center rounded-full text-sm font-bold",
                          day === today && "bg-primary text-primary-foreground",
                          day === selectedDay && day !== today && "tint",
                        )}
                      >
                        {Number(day.slice(8))}
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {formatWeekdayShort(day)}
                      </span>
                    </h3>
                    <CalendarAddButton date={day} onAdd={onAddEntry} />
                  </div>
                  <div className="row-start-2 row-end-4 grid min-h-24 grid-cols-1 grid-rows-subgrid border-b bg-folder-fixed/15 px-1.5 pb-2 dark:bg-folder-fixed/10">
                    {fixed.length > 0 ? (
                      <ul aria-label={`${day} Fixed`} className="row-start-2 space-y-1.5">
                        {fixed.map(renderCard)}
                      </ul>
                    ) : null}
                  </div>
                  <div className="row-start-4 row-end-6 grid min-h-24 grid-cols-1 grid-rows-subgrid px-1.5 pb-2">
                    {planned.length > 0 ? (
                      <ul aria-label={`${day} Planned`} className="row-start-2 space-y-1.5">
                        {planned.map(renderCard)}
                      </ul>
                    ) : null}
                  </div>
                </div>
              ))}

              {/* One visible label per band; each day's list carries its own accessible name. */}
              {[
                { label: "Fixed", row: "row-start-2", color: "bg-folder-fixed" },
                { label: "Planned", row: "row-start-4", color: "bg-folder-planned" },
              ].map(({ label, row, color }) => (
                <div
                  key={label}
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none sticky left-0 col-span-full justify-self-start px-2 py-1.5",
                    row,
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold text-folder-foreground",
                      color,
                    )}
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
          {scrollEdges.left ? (
            <div
              aria-hidden="true"
              data-scroll-edge="left"
              className="pointer-events-none absolute inset-y-0 left-0 z-20 w-5 bg-gradient-to-r from-foreground/12 to-transparent @4xl:rounded-bl-none"
            />
          ) : null}
          {scrollEdges.right ? (
            <div
              aria-hidden="true"
              data-scroll-edge="right"
              className="pointer-events-none absolute inset-y-0 right-0 z-20 w-5 rounded-br-xl bg-gradient-to-l from-foreground/12 to-transparent @4xl:rounded-r-xl"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
