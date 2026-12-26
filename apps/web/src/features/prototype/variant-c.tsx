// PROTOTYPE C "Triage": mail-style list and reading pane driven by the keyboard; swipe on phone.
// Eight destinations become five. Calendar is a List / Calendar switch inside Future Log.
import { addCalendarDays, buildFutureLogMonths } from "@housekeeping/domain/entry";
import {
  ArrowLeft,
  Ban,
  CalendarPlus,
  Check,
  Hourglass,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import type { Proto, ProtoView } from "./data";
import { entriesIn, entriesOn, format, isActive, monthDays } from "./data";
import { VIEW_META } from "./meta";
import {
  Capture,
  DoneToggle,
  EntryFields,
  EntryTitle,
  FutureLogList,
  MetaLine,
  Segmented,
} from "./parts";
import { Sheet } from "./variant-a";

const RAIL: ProtoView[] = ["today", "inbox", "review", "future-log", "all"];

interface Group {
  label: string;
  items: Entry[];
}

function groupsFor(view: ProtoView, proto: Proto): Group[] {
  const items = entriesIn(view, proto);
  if (view === "today") {
    const due = items.filter((entry) => entry.deadline !== null);
    const late = items.filter((entry) => !due.includes(entry) && (entry.daysOverdue ?? 0) > 0);
    return [
      { label: "Deadlines", items: due },
      { label: "Overdue", items: late },
      {
        label: "Planned today",
        items: items.filter((entry) => !due.includes(entry) && !late.includes(entry)),
      },
    ];
  }
  if (view === "review") {
    return (["inbox", "waiting", "stale", "someday"] as const).map((step) => ({
      label: VIEW_META[step].label,
      items: entriesIn(step, proto),
    }));
  }
  return [{ label: "", items }];
}

export function VariantC({ proto }: Readonly<{ proto: Proto }>) {
  const { today } = proto;
  const view = RAIL.includes(proto.view) ? proto.view : "today";
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [pushed, setPushed] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [mode, setMode] = useState<"list" | "calendar">("calendar");
  const searchRef = useRef<HTMLInputElement>(null);

  const groups = groupsFor(view, proto)
    .map((group) => ({
      ...group,
      items: group.items.filter((entry) => entry.title.toLowerCase().includes(query.toLowerCase())),
    }))
    .filter((group) => group.items.length > 0);
  const flat = groups.flatMap((group) => group.items);
  const planning = view === "future-log";
  const focused =
    proto.entries.find((entry) => entry.id === focusId) ?? (planning ? undefined : flat[0]);

  const actions = [
    { key: "e", label: "Done", icon: Check, patch: { status: "done" } },
    { key: "t", label: "Today", icon: CalendarPlus, patch: { date: today, status: "open" } },
    {
      key: "m",
      label: "Tomorrow",
      icon: CalendarPlus,
      patch: { date: addCalendarDays(today, 1), status: "open" },
    },
    { key: "w", label: "Waiting", icon: Hourglass, patch: { status: "waiting" } },
    { key: "s", label: "Someday", icon: Sparkles, patch: { status: "someday" } },
    { key: "x", label: "Drop", icon: Ban, patch: { status: "dropped" } },
  ] satisfies { key: string; label: string; icon: typeof Check; patch: Partial<Entry> }[];

  function step(offset: number) {
    const index = flat.findIndex((entry) => entry.id === focused?.id);
    const next = flat[Math.min(flat.length - 1, Math.max(0, index + offset))];
    if (next) {
      setFocusId(next.id);
      document.getElementById(`row-${next.id}`)?.scrollIntoView({ block: "nearest" });
    }
  }

  function act(patch: Partial<Entry>) {
    if (!focused) {
      return;
    }
    const index = flat.findIndex((entry) => entry.id === focused.id);
    setFocusId((flat[index + 1] ?? flat[index - 1])?.id ?? null);
    proto.update([focused.id], patch);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        capturing ||
        target.closest("input, textarea, select")
      ) {
        return;
      }
      const action = actions.find((candidate) => candidate.key === event.key);
      if (event.key === "j" || event.key === "ArrowDown") {
        step(1);
      } else if (event.key === "k" || event.key === "ArrowUp") {
        step(-1);
      } else if (event.key === "/") {
        searchRef.current?.focus();
      } else if (event.key === "n") {
        setCapturing(true);
      } else if (action) {
        act(action.patch);
      } else {
        return;
      }
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function open(id: string) {
    setFocusId(id);
    setPushed(true);
  }

  function go(next: ProtoView) {
    proto.setView(next);
    setFocusId(null);
    setPushed(false);
  }

  return (
    <div className="flex h-full flex-col md:flex-row">
      <nav
        aria-label="Main navigation"
        className="proto-noscroll flex shrink-0 gap-1 overflow-x-auto px-3 pb-2 pt-4 md:w-24 md:flex-col md:border-r md:bg-card md:px-2 md:pt-4"
      >
        {RAIL.map((target) => {
          const { icon: Icon, label } = VIEW_META[target];
          const total =
            target === "all" || target === "future-log" ? 0 : entriesIn(target, proto).length;
          return (
            <button
              key={target}
              type="button"
              aria-current={view === target ? "page" : undefined}
              onClick={() => go(target)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium md:h-16 md:flex-col md:justify-center md:gap-1 md:rounded-lg md:px-1 md:text-xs",
                view === target
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="hidden size-5 md:block" />
              <span>
                {label}
                {total > 0 ? <span className="opacity-75">{` ${total}`}</span> : null}
              </span>
            </button>
          );
        })}
      </nav>

      <section
        aria-label={VIEW_META[view].label}
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col",
          !planning && "md:w-96 md:flex-none md:border-r",
        )}
      >
        <div className="hidden items-center gap-2 border-b px-4 py-2 md:flex">
          {planning ? (
            <PlanSwitch mode={mode} onChange={setMode} />
          ) : (
            <>
              <Search className="size-4 text-muted-foreground" />
              <input
                ref={searchRef}
                type="search"
                aria-label="Search entries"
                placeholder="Search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-8 min-w-0 flex-1 bg-transparent text-sm placeholder:text-muted-foreground"
              />
            </>
          )}
          <button
            type="button"
            aria-label="New entry"
            onClick={() => setCapturing(true)}
            className="ml-auto flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground"
          >
            <Plus className="size-4" />
          </button>
        </div>
        {planning ? (
          <div className="px-4 pb-2 md:hidden">
            <PlanSwitch mode={mode} onChange={setMode} />
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {planning && mode === "list" ? <FutureLogList proto={proto} onOpen={open} /> : null}
          {planning && mode === "calendar" ? <YearCalendar proto={proto} onOpen={open} /> : null}
          {planning
            ? null
            : groups.map((group) => (
                <section key={group.label}>
                  {group.label ? (
                    <h2 className="px-4 pb-1.5 pt-5 text-sm font-semibold">
                      {group.label}{" "}
                      <span className="font-normal text-muted-foreground">
                        {group.items.length}
                      </span>
                    </h2>
                  ) : null}
                  <ul>
                    {group.items.map((entry) => (
                      <SwipeRow
                        key={entry.id}
                        entry={entry}
                        proto={proto}
                        active={focused?.id === entry.id}
                        onOpen={() => open(entry.id)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
          {!planning && flat.length === 0 ? (
            <p className="px-6 py-16 text-center text-sm text-muted-foreground">
              {VIEW_META[view].empty}
            </p>
          ) : null}
        </div>
        <footer className="flex shrink-0 items-center gap-2 border-t bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-muted px-4 text-muted-foreground">
            <Search className="size-4 shrink-0" />
            <input
              type="search"
              aria-label="Search entries"
              placeholder="Search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                if (planning) {
                  go("all");
                }
              }}
              className="min-w-0 flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground"
            />
          </label>
          <button
            type="button"
            aria-label="New entry"
            onClick={() => setCapturing(true)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Plus className="size-5" />
          </button>
        </footer>
      </section>

      {focused ? (
        <section
          aria-label="Entry details"
          className={cn(
            "min-w-0 flex-col bg-background md:static md:flex",
            planning ? "md:w-96 md:border-l" : "md:flex-1",
            pushed ? "absolute inset-0 z-20 flex" : "hidden",
          )}
        >
          <div className="border-b px-2 py-1.5 md:hidden">
            <button
              type="button"
              onClick={() => setPushed(false)}
              className="flex h-11 items-center gap-1.5 px-2 text-sm font-medium text-primary"
            >
              <ArrowLeft className="size-5" /> {VIEW_META[view].label}
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-5 md:p-8">
            <div className="max-w-xl">
              <EntryFields key={focused.id} entry={focused} proto={proto} />
            </div>
          </div>
          {planning ? null : (
            <div
              role="toolbar"
              aria-label="Triage"
              className="flex shrink-0 border-t bg-card p-2 md:gap-1 md:px-6"
            >
              {actions.map(({ key, label, icon: Icon, patch }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    act(patch);
                    setPushed(false);
                  }}
                  className="flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md text-[11px] hover:bg-muted md:h-9 md:flex-none md:flex-row md:px-2.5 md:text-sm"
                >
                  <Icon className="size-5 md:hidden" />
                  {label}
                  <kbd className="hidden rounded border bg-background px-1.5 font-sans text-xs uppercase text-muted-foreground md:block">
                    {key}
                  </kbd>
                </button>
              ))}
              <span className="ml-auto hidden items-center text-xs text-muted-foreground xl:flex">
                ↑ ↓ to move
              </span>
            </div>
          )}
        </section>
      ) : null}

      <Sheet open={capturing} label="New entry" onClose={() => setCapturing(false)}>
        <Capture
          proto={proto}
          placeholder="What's on your mind?"
          autoFocus
          onAdded={() => setCapturing(false)}
        />
        <p className="pt-3 text-sm text-muted-foreground">Goes to Inbox</p>
      </Sheet>
    </div>
  );
}

function PlanSwitch({
  mode,
  onChange,
}: Readonly<{ mode: "list" | "calendar"; onChange: (mode: "list" | "calendar") => void }>) {
  return (
    <Segmented
      label="Future Log layout"
      value={mode}
      onChange={onChange}
      options={[
        { value: "calendar", label: "Calendar" },
        { value: "list", label: "List" },
      ]}
    />
  );
}

/** Native scroll-snap swipe: slide a row left to reveal its actions. */
function SwipeRow({
  entry,
  proto,
  active,
  onOpen,
}: Readonly<{ entry: Entry; proto: Proto; active: boolean; onOpen: () => void }>) {
  const act = (patch: Partial<Entry>) => proto.update([entry.id], patch);
  return (
    <li
      id={`row-${entry.id}`}
      className="proto-noscroll flex snap-x snap-mandatory overflow-x-auto border-b md:overflow-hidden"
    >
      <div
        className={cn(
          "flex w-full shrink-0 snap-start items-start gap-3 px-4 py-3",
          active && "md:bg-secondary/70",
        )}
      >
        <span className="pt-1">
          <DoneToggle entry={entry} proto={proto} />
        </span>
        <button
          type="button"
          onClick={onOpen}
          aria-current={active ? "true" : undefined}
          className="min-w-0 flex-1 space-y-1 text-left"
        >
          <EntryTitle entry={entry} className="text-base md:text-sm md:font-medium" />
          <MetaLine entry={entry} today={proto.today} />
        </button>
      </div>
      <div className="flex shrink-0 snap-end text-xs font-medium md:hidden">
        <button
          type="button"
          onClick={() => act({ date: addCalendarDays(proto.today, 1), status: "open" })}
          className="w-20 bg-primary text-primary-foreground"
        >
          Tomorrow
        </button>
        <button
          type="button"
          onClick={() => act({ status: "someday" })}
          className="w-20 bg-secondary text-secondary-foreground"
        >
          Someday
        </button>
        <button
          type="button"
          onClick={() => act({ status: "dropped" })}
          className="w-16 bg-destructive text-destructive-foreground"
        >
          Drop
        </button>
      </div>
    </li>
  );
}

function YearCalendar({ proto, onOpen }: Readonly<{ proto: Proto; onOpen: (id: string) => void }>) {
  const { today } = proto;
  const [picked, setPicked] = useState(today);
  const active = proto.entries.filter(isActive);
  const months = buildFutureLogMonths({ today, entryDates: active.map((entry) => entry.date) });
  const items =
    picked.length === 7
      ? active.filter((entry) => entry.date?.startsWith(picked))
      : entriesOn(picked, active);

  return (
    <div>
      <section
        aria-live="polite"
        className="sticky top-0 z-10 border-b bg-background px-4 py-3 md:px-6"
      >
        <h2 className="text-sm font-semibold">
          {format(
            picked,
            picked.length === 7
              ? { month: "long", year: "numeric" }
              : { weekday: "long", day: "numeric", month: "long" },
          )}
        </h2>
        <ul className="flex max-h-32 flex-wrap gap-x-5 overflow-y-auto">
          {items.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => onOpen(entry.id)}
                className="flex min-h-9 items-center gap-1.5 text-sm hover:text-primary"
              >
                {entry.time ? <span className="text-muted-foreground">{entry.time}</span> : null}
                <EntryTitle entry={entry} />
              </button>
            </li>
          ))}
          {items.length === 0 ? (
            <li className="flex min-h-9 items-center text-sm text-muted-foreground">
              Nothing planned
            </li>
          ) : null}
        </ul>
      </section>
      <div className="grid gap-x-8 gap-y-8 p-4 md:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] md:p-6">
        {months.map((month) => {
          const anyDay = active.filter((entry) => entry.date === month).length;
          return (
            <section key={month}>
              <button
                type="button"
                aria-pressed={picked === month}
                onClick={() => setPicked(month)}
                className="flex w-full items-baseline justify-between pb-2 text-left hover:text-primary"
              >
                <span className={cn("text-sm font-semibold", picked === month && "text-primary")}>
                  {format(month, { month: "long", year: "numeric" })}
                </span>
                {anyDay > 0 ? (
                  <span className="text-xs text-muted-foreground">{anyDay} any day</span>
                ) : null}
              </button>
              <div className="grid grid-cols-7 gap-0.5">
                {monthDays(month).map((date) => {
                  if (!date.startsWith(month)) {
                    return <span key={date} />;
                  }
                  const found = entriesOn(date, active);
                  return (
                    <button
                      key={date}
                      type="button"
                      aria-pressed={picked === date}
                      aria-label={`${format(date, { day: "numeric", month: "long" })}, ${found.length} entries`}
                      onClick={() => setPicked(date)}
                      className={cn(
                        "flex h-11 items-center justify-center rounded-md text-sm text-muted-foreground hover:bg-muted md:h-8 md:text-xs",
                        found.length > 0 && "bg-secondary font-semibold text-secondary-foreground",
                        found.some((entry) => entry.deadline === date) && "text-destructive",
                        date === today &&
                          "bg-primary font-semibold text-primary-foreground hover:bg-primary",
                        picked === date && "outline-2 outline-primary",
                      )}
                    >
                      {Number(date.slice(8))}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
