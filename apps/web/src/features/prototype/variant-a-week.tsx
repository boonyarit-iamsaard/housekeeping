// PROTOTYPE A, week calendar. Question: does splitting each day into Fixed and Planned, fed by
// an "any day this month" list, make planning a week feel right? Dragging changes only the Date.
import { isClosedEntryStatus } from "@housekeeping/domain/entry";
import { Flag } from "lucide-react";
import { useState } from "react";
import type { DragEvent, ReactNode } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import type { Proto } from "./data";
import { entriesOn, format, isActive, splitDay, weekDays } from "./data";
import { Capture, Deadline, DoneToggle, Overdue } from "./parts";

export function WeekBoard({
  proto,
  day,
  openId,
  onOpen,
}: Readonly<{ proto: Proto; day: string; openId: string | null; onOpen: (id: string) => void }>) {
  const { entries, today } = proto;
  const [over, setOver] = useState<string | null>(null);
  const week = weekDays(day);
  const months = [...new Set(week.map((date) => date.slice(0, 7)))];
  const active = entries.filter(isActive);
  const days = week.map((date) => {
    // Closed entries stay on their day so the week can be looked back on.
    const closed = entries.filter(
      (entry) => isClosedEntryStatus(entry.status) && entry.date === date,
    );
    return { date, ...splitDay(date, [...entriesOn(date, active), ...closed]) };
  });

  function dropTarget(date: string) {
    return {
      onDragOver: (event: DragEvent) => {
        event.preventDefault();
        setOver(date);
      },
      onDragLeave: () => setOver(null),
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        setOver(null);
        const id = event.dataTransfer.getData("text/plain");
        if (entries.some((entry) => entry.id === id && entry.date !== date)) {
          proto.update([id], { date });
        }
      },
    };
  }

  function card(entry: Entry, { fixedOn, movable }: { fixedOn?: string; movable: boolean }) {
    const due = fixedOn !== undefined && entry.deadline === fixedOn;
    const closed = !isActive(entry);
    return (
      <li
        key={entry.id}
        draggable={movable}
        onDragStart={(event) => event.dataTransfer.setData("text/plain", entry.id)}
        className={cn(
          "flex items-start gap-2 rounded-md p-2",
          movable && "cursor-grab border bg-background active:cursor-grabbing",
          fixedOn && "bg-secondary text-secondary-foreground",
          openId === entry.id && "ring-2 ring-primary",
        )}
      >
        <DoneToggle entry={entry} proto={proto} />
        <button
          type="button"
          onClick={() => onOpen(entry.id)}
          className="min-w-0 flex-1 space-y-0.5 text-left text-xs"
        >
          {due ? (
            <span className="flex items-center gap-1 font-medium text-destructive">
              <Flag className="size-3" /> Due
            </span>
          ) : null}
          {entry.time && !due ? <span className="block font-semibold">{entry.time}</span> : null}
          <span
            className={cn(
              "block break-words text-[13px] font-medium leading-snug",
              closed && "text-muted-foreground line-through",
            )}
          >
            {entry.title}
          </span>
          <span className="flex flex-wrap gap-x-2 text-muted-foreground empty:hidden">
            {entry.status === "waiting" ? <span>Waiting</span> : null}
            <Overdue entry={entry} />
            {due || closed ? null : <Deadline entry={entry} today={today} />}
          </span>
        </button>
      </li>
    );
  }

  function row(name: string, content: (index: number) => ReactNode) {
    return days.map(({ date }, index) => (
      <section
        key={date}
        {...dropTarget(date)}
        aria-label={`${name}, ${format(date, { weekday: "long", day: "numeric", month: "long" })}`}
        className={cn(
          "min-w-0 border-r p-1.5 [&:nth-child(7n)]:border-r-0",
          name === "Fixed" && "bg-card",
          over === date && "bg-muted",
        )}
      >
        <ul className="space-y-1.5">{content(index)}</ul>
      </section>
    ));
  }

  const columns = "grid grid-cols-[repeat(7,minmax(7rem,1fr))]";
  return (
    <div className="flex min-h-0 flex-1 border-t">
      {/* The detail pane takes this list's place, so the days keep a readable width. */}
      {openId ? null : (
        <aside
          aria-label="Any day this month"
          className="w-56 shrink-0 space-y-6 overflow-y-auto border-r p-3"
        >
          {months.map((month) => (
            <section
              key={month}
              {...dropTarget(month)}
              aria-label={`Any day in ${format(month, { month: "long" })}`}
              className={cn("min-h-40 space-y-2 rounded-lg", over === month && "bg-muted")}
            >
              <h3 className="text-sm font-semibold">
                Any day in {format(month, { month: "long" })}
              </h3>
              <ul className="space-y-1.5">
                {active
                  .filter((entry) => entry.date === month)
                  .map((entry) => card(entry, { movable: true }))}
              </ul>
              <Capture
                proto={proto}
                defaults={{ date: month }}
                placeholder={`Add to ${format(month, { month: "long" })}`}
              />
            </section>
          ))}
        </aside>
      )}
      <div className="min-w-0 flex-1 overflow-auto">
        <div className="flex min-h-full min-w-[49rem] flex-col">
          <div className={cn(columns, "sticky top-0 z-10 border-b bg-background")}>
            {week.map((date) => (
              <h3
                key={date}
                aria-current={date === today ? "date" : undefined}
                className={cn(
                  "flex items-baseline gap-1.5 px-3 py-2",
                  date === today ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span className="text-lg font-semibold">{Number(date.slice(8))}</span>
                <span className="text-xs">
                  {date === today ? "Today" : format(date, { weekday: "short" })}
                </span>
              </h3>
            ))}
          </div>
          <p className="bg-card px-3 pt-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Fixed</span> events, set times,
            deadlines
          </p>
          <div className={cn(columns, "min-h-20 border-b")}>
            {row("Fixed", (index) =>
              days[index]?.fixed.map((entry) =>
                card(entry, { fixedOn: days[index]?.date, movable: false }),
              ),
            )}
          </div>
          <p className="px-3 pt-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Planned</span> drag to another day, or
            back to the month
          </p>
          <div className={cn(columns, "flex-1")}>
            {row("Planned", (index) =>
              days[index]?.planned.map((entry) => card(entry, { movable: isActive(entry) })),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
