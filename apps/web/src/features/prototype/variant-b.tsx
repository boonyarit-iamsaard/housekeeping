// PROTOTYPE B "Planner": the calendar is the app. Drag from a queue onto days or months.
// Calendar replaces Future Log; month-level entries live in the month strip.
import { addCalendarDays, buildFutureLogMonths } from "@housekeeping/domain/entry";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { useState } from "react";
import type { DragEvent } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import type { Proto, ProtoView } from "./data";
import { entriesIn, entriesOn, format, isActive, weekDays } from "./data";
import { VIEW_META } from "./meta";
import { Capture, DoneToggle, EntryFields, EntryTitle, MetaLine, Segmented } from "./parts";
import { Sheet } from "./variant-a";

const QUEUES = (["inbox", "waiting", "stale", "someday"] as const).map((value) => ({
  value,
  label: VIEW_META[value].label,
}));
type Queue = (typeof QUEUES)[number]["value"];

export function VariantB({ proto }: Readonly<{ proto: Proto }>) {
  const { today } = proto;
  const [day, setDay] = useState(today);
  const [queue, setQueue] = useState<Queue>("inbox");
  const [queueOpen, setQueueOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const active = proto.entries.filter(isActive);
  const week = weekDays(day);
  const month = day.slice(0, 7);
  const months = buildFutureLogMonths({ today, entryDates: active.map((entry) => entry.date) });
  const anyDay = active.filter((entry) => entry.date === month);
  const queued = entriesIn(queue as ProtoView, proto);
  const openEntry = proto.entries.find((entry) => entry.id === openId);

  function onDay(date: string): Entry[] {
    const planned = entriesOn(date, active).filter(
      (entry) => date === today || !entry.daysOverdue || entry.deadline === date,
    );
    if (date !== today) {
      return planned;
    }
    const late = active.filter(
      (entry) => (entry.daysOverdue ?? 0) > 0 && !entry.isStale && !planned.includes(entry),
    );
    return [...late, ...planned];
  }

  function dropTarget(date: string | null) {
    const key = date ?? "queue";
    return {
      onDragOver: (event: DragEvent) => {
        event.preventDefault();
        setOver(key);
      },
      onDragLeave: () => setOver(null),
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        setOver(null);
        const id = event.dataTransfer.getData("text/plain");
        const entry = proto.entries.find((candidate) => candidate.id === id);
        if (entry) {
          proto.update([id], {
            date,
            status: "open",
            time: date?.length === 10 ? entry.time : null,
          });
        }
      },
    };
  }

  function card(entry: Entry) {
    return (
      <li
        key={entry.id}
        draggable
        onDragStart={(event) => event.dataTransfer.setData("text/plain", entry.id)}
        className={cn(
          "flex cursor-grab items-start gap-2.5 rounded-lg border bg-background p-2.5 active:cursor-grabbing",
          entry.type === "event" && "border-transparent bg-secondary",
        )}
      >
        <DoneToggle entry={entry} proto={proto} />
        <button
          type="button"
          onClick={() => setOpenId(entry.id)}
          className="min-w-0 flex-1 space-y-1 text-left"
        >
          <span className="block text-sm font-medium leading-snug">{entry.title}</span>
          <MetaLine entry={entry} today={today} />
        </button>
      </li>
    );
  }

  const queuePicker = (
    <Segmented
      label="Queue"
      options={QUEUES}
      value={queue}
      onChange={setQueue}
      className="w-full"
    />
  );

  return (
    <>
      {/* Desktop */}
      <div className="hidden h-full flex-col md:flex">
        <header className="flex items-center gap-1 px-5 py-3">
          <p className="w-[17.5rem] text-sm font-semibold">Housekeeping</p>
          <h1 className="mr-3 text-lg font-semibold">
            {format(week[0] ?? day, { day: "numeric", month: "short" })} to{" "}
            {format(week[6] ?? day, { day: "numeric", month: "short", year: "numeric" })}
          </h1>
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setDay(addCalendarDays(day, -7))}
            className="flex size-8 items-center justify-center rounded-md hover:bg-muted"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setDay(today)}
            className="h-8 rounded-md px-3 text-sm hover:bg-muted"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next week"
            onClick={() => setDay(addCalendarDays(day, 7))}
            className="flex size-8 items-center justify-center rounded-md hover:bg-muted"
          >
            <ChevronRight className="size-4" />
          </button>
        </header>
        <div className="flex min-h-0 flex-1">
          <aside
            {...dropTarget(null)}
            aria-label="Queue"
            className={cn(
              "flex w-72 shrink-0 flex-col border-r border-t bg-card",
              over === "queue" && "bg-secondary",
            )}
          >
            <div className="space-y-3 p-3">
              {queuePicker}
              <Capture
                proto={proto}
                defaults={queue === "waiting" || queue === "someday" ? { status: queue } : {}}
                placeholder={
                  queue === "stale" ? "Add to Inbox" : `Add to ${VIEW_META[queue].label}`
                }
              />
            </div>
            <ul className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">{queued.map(card)}</ul>
            <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
              Drag onto a day or month to plan it. Drag back to clear its date.
            </p>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col border-t">
            <div
              role="group"
              aria-label="Months"
              className="proto-noscroll flex shrink-0 overflow-x-auto border-b"
            >
              {months.map((target) => {
                const total = active.filter((entry) => entry.date?.startsWith(target)).length;
                return (
                  <button
                    key={target}
                    type="button"
                    {...dropTarget(target)}
                    aria-pressed={target === month}
                    onClick={() => setDay(target === today.slice(0, 7) ? today : `${target}-01`)}
                    className={cn(
                      "min-w-16 flex-1 border-r px-2.5 py-2 text-left text-xs last:border-r-0 hover:bg-muted",
                      target === month && "bg-secondary font-semibold text-secondary-foreground",
                      over === target && "bg-primary text-primary-foreground",
                    )}
                  >
                    <span className="block">
                      {format(
                        target,
                        target.endsWith("-01")
                          ? { month: "short", year: "2-digit" }
                          : { month: "short" },
                      )}
                    </span>
                    <span className="opacity-80">{total || "–"}</span>
                  </button>
                );
              })}
            </div>
            {anyDay.length > 0 ? (
              <div className="flex shrink-0 items-center gap-3 border-b px-3 py-2">
                <h2 className="text-xs text-muted-foreground">
                  Any day in {format(month, { month: "long" })}
                </h2>
                <ul className="flex flex-wrap gap-1.5">
                  {anyDay.map((entry) => (
                    <li
                      key={entry.id}
                      draggable
                      onDragStart={(event) => event.dataTransfer.setData("text/plain", entry.id)}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenId(entry.id)}
                        className="h-7 cursor-grab rounded-md border px-2.5 text-xs font-medium hover:bg-muted"
                      >
                        {entry.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="grid min-h-0 flex-1 grid-cols-[repeat(7,minmax(9rem,1fr))] overflow-auto">
              {week.map((date) => (
                <section
                  key={date}
                  {...dropTarget(date)}
                  aria-label={format(date, { weekday: "long", day: "numeric", month: "long" })}
                  className={cn(
                    "min-h-full border-r p-2 last:border-r-0",
                    over === date && "bg-secondary",
                  )}
                >
                  <h2
                    className={cn(
                      "flex items-baseline gap-1.5 px-1 pb-2.5 pt-1",
                      date === today ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    <span className="text-lg font-semibold">{Number(date.slice(8))}</span>
                    <span className="text-xs">
                      {date === today ? "Today" : format(date, { weekday: "short" })}
                    </span>
                  </h2>
                  <ul className="space-y-1.5">{onDay(date).map(card)}</ul>
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Phone: one day at a time, capture docked under the thumb */}
      <div className="flex h-full flex-col md:hidden">
        <header className="shrink-0 border-b bg-card px-2 pb-2 pt-4">
          <div className="flex items-center px-2 pb-2">
            <h1 className="mr-auto text-xl font-bold tracking-tight">
              {day === today ? "Today" : format(day, { weekday: "long" })}
            </h1>
            <button
              type="button"
              aria-label="Previous week"
              onClick={() => setDay(addCalendarDays(day, -7))}
              className="flex size-10 items-center justify-center"
            >
              <ChevronLeft className="size-5" />
            </button>
            <select
              aria-label="Month"
              value={month}
              onChange={(event) =>
                setDay(
                  event.target.value === today.slice(0, 7) ? today : `${event.target.value}-01`,
                )
              }
              className="h-10 bg-transparent text-sm font-medium"
            >
              {months.includes(month) ? null : (
                <option value={month}>{format(month, { month: "short", year: "numeric" })}</option>
              )}
              {months.map((target) => (
                <option key={target} value={target}>
                  {format(target, { month: "short", year: "numeric" })}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Next week"
              onClick={() => setDay(addCalendarDays(day, 7))}
              className="flex size-10 items-center justify-center"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
          <div className="grid grid-cols-7">
            {week.map((date) => (
              <button
                key={date}
                type="button"
                aria-pressed={date === day}
                aria-label={format(date, { weekday: "long", day: "numeric", month: "long" })}
                onClick={() => setDay(date)}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl",
                  date === day && "bg-primary text-primary-foreground",
                  date === today && date !== day && "text-primary",
                )}
              >
                <span className="text-xs opacity-80">{format(date, { weekday: "short" })}</span>
                <span className="text-lg font-semibold leading-tight">{Number(date.slice(8))}</span>
                <span
                  className={cn("size-1 rounded-full", onDay(date).length > 0 && "bg-current")}
                />
              </button>
            ))}
          </div>
        </header>
        <main className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
          <ul className="space-y-2">{onDay(day).map(card)}</ul>
          {onDay(day).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nothing planned. Add something below, or pull it from the queue.
            </p>
          ) : null}
          {anyDay.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">
                Any day in {format(month, { month: "long" })}
              </h2>
              <ul className="space-y-2">{anyDay.map(card)}</ul>
            </section>
          ) : null}
        </main>
        <footer className="flex shrink-0 items-center gap-2 border-t bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            aria-label={`Open queue, ${entriesIn("inbox", proto).length} in Inbox`}
            onClick={() => setQueueOpen(true)}
            className="relative flex size-11 shrink-0 items-center justify-center rounded-lg border border-input bg-background"
          >
            <Layers className="size-5" />
            <span className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
              {entriesIn("inbox", proto).length}
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <Capture
              proto={proto}
              defaults={{ date: day }}
              placeholder={`Add to ${day === today ? "today" : format(day, { weekday: "short", day: "numeric", month: "short" })}`}
            />
          </div>
        </footer>
        <Sheet open={queueOpen} label="Queue" onClose={() => setQueueOpen(false)}>
          {queuePicker}
          <ul className="pt-2">
            {queued.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 border-b py-2 last:border-0">
                <button
                  type="button"
                  onClick={() => {
                    setQueueOpen(false);
                    setOpenId(entry.id);
                  }}
                  className="min-w-0 flex-1 space-y-0.5 py-1 text-left"
                >
                  <EntryTitle entry={entry} className="text-base" />
                  <MetaLine entry={entry} today={today} />
                </button>
                <button
                  type="button"
                  aria-label={`Plan ${entry.title} for ${format(day, { day: "numeric", month: "long" })}`}
                  onClick={() => proto.update([entry.id], { date: day, status: "open" })}
                  className="h-10 shrink-0 rounded-lg bg-secondary px-3 text-sm font-medium text-secondary-foreground"
                >
                  {day === today ? "Today" : format(day, { weekday: "short", day: "numeric" })}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      </div>

      <Sheet open={openEntry !== undefined} label="Entry details" onClose={() => setOpenId(null)}>
        {openEntry ? <EntryFields entry={openEntry} proto={proto} /> : null}
      </Sheet>
    </>
  );
}
