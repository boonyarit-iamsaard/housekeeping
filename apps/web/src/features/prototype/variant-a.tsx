// PROTOTYPE A "Workbench": sidebar, sortable table, bulk triage, docked detail.
// Calendar is its own destination beside Future Log.
import { addCalendarDays, addCalendarMonths } from "@housekeeping/domain/entry";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import type { Proto, ProtoView } from "./data";
import {
  AREAS,
  entriesIn,
  entriesOn,
  format,
  isActive,
  monthDays,
  splitDay,
  weekDays,
} from "./data";
import { datePresets, displayDate, STATUS_META, VIEW_META } from "./meta";
import {
  Capture,
  CloseButton,
  Deadline,
  DoneToggle,
  EntryFields,
  EntryTitle,
  FutureLogList,
  MetaLine,
  Overdue,
  Segmented,
} from "./parts";
import { WeekBoard } from "./variant-a-week";

const NAV: { heading?: string; views: ProtoView[] }[] = [
  { views: ["today", "inbox", "calendar", "future-log"] },
  { heading: "Review", views: ["waiting", "someday", "stale"] },
  { heading: "Archive", views: ["all"] },
];
const TABS: ProtoView[] = ["today", "inbox", "calendar", "future-log"];
const MORE: ProtoView[] = ["waiting", "someday", "stale", "all"];

type SortKey = "title" | "status" | "area" | "date" | "deadline";
const COLUMNS: { key: SortKey; label: string; className: string }[] = [
  { key: "title", label: "Title", className: "" },
  { key: "status", label: "Status", className: "w-24" },
  { key: "area", label: "Area", className: "w-24" },
  { key: "date", label: "Date", className: "w-32" },
  { key: "deadline", label: "Deadline", className: "w-32" },
];

function sortValue(entry: Readonly<Entry>, key: SortKey): string {
  return key === "area" ? entry.area.name : (entry[key] ?? "~");
}

export function VariantA({ proto }: Readonly<{ proto: Proto }>) {
  const view = proto.view === "review" ? "today" : proto.view;
  const [openId, setOpenId] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const openEntry = proto.entries.find((entry) => entry.id === openId);
  const count = (target: ProtoView) => entriesIn(target, proto).length;

  function go(next: ProtoView) {
    proto.setView(next);
    setMoreOpen(false);
    setOpenId(null);
  }

  return (
    <div className="flex h-full">
      <aside className="hidden w-56 shrink-0 flex-col border-r bg-card md:flex">
        <p className="px-5 pb-3 pt-5 text-sm font-semibold">Housekeeping</p>
        <nav aria-label="Main navigation" className="flex-1 space-y-5 px-2.5">
          {NAV.map((section) => (
            <div key={section.views[0]}>
              {section.heading ? (
                <p className="px-2.5 pb-1 text-xs text-muted-foreground">{section.heading}</p>
              ) : null}
              {section.views.map((target) => {
                const { icon: Icon, label } = VIEW_META[target];
                return (
                  <button
                    key={target}
                    type="button"
                    aria-current={view === target ? "page" : undefined}
                    onClick={() => go(target)}
                    className={cn(
                      "flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-sm",
                      view === target
                        ? "bg-secondary font-medium text-secondary-foreground"
                        : "hover:bg-muted",
                    )}
                  >
                    <Icon className="size-4" />
                    {label}
                    {target === "calendar" || target === "future-log" || target === "all" ? null : (
                      <span
                        className={cn(
                          "ml-auto text-xs",
                          target === "stale"
                            ? "font-medium text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        {count(target)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-end justify-between px-4 pb-2 pt-5 md:items-center md:border-b md:px-6 md:py-3">
          <h1 className="text-[1.75rem] font-bold leading-none tracking-tight md:text-base md:font-semibold">
            {VIEW_META[view].label}
          </h1>
          <button
            type="button"
            onClick={() => setCapturing(true)}
            className="hidden h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground md:inline-flex"
          >
            <Plus className="size-4" /> New entry
          </button>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto pb-24 md:pb-0">
          {view === "calendar" ? (
            <CalendarView proto={proto} openId={openId} onOpen={setOpenId} />
          ) : null}
          {view === "future-log" ? <FutureLogList proto={proto} onOpen={setOpenId} /> : null}
          {view === "calendar" || view === "future-log" ? null : (
            <ListView key={view} view={view} proto={proto} openId={openId} onOpen={setOpenId} />
          )}
        </main>
      </div>

      {openEntry ? (
        <aside
          aria-label="Entry details"
          className="hidden w-[22rem] shrink-0 overflow-y-auto border-l px-5 pb-8 md:block"
        >
          <div className="flex items-center justify-between py-2.5">
            <p className="text-sm text-muted-foreground">Details</p>
            <CloseButton label="Close details" onClick={() => setOpenId(null)} />
          </div>
          <EntryFields entry={openEntry} proto={proto} />
        </aside>
      ) : null}

      {/* Phone chrome */}
      <button
        type="button"
        aria-label="Capture entry"
        onClick={() => setCapturing(true)}
        className="absolute bottom-20 right-4 z-20 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg active:scale-95 md:hidden"
      >
        <Plus className="size-6" />
      </button>
      <nav
        aria-label="Mobile navigation"
        className="absolute inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map((target) => {
          const { icon: Icon, label } = VIEW_META[target];
          return (
            <button
              key={target}
              type="button"
              aria-current={view === target ? "page" : undefined}
              onClick={() => go(target)}
              className={cn(
                "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px]",
                view === target ? "font-semibold text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-[22px]" />
              {label}
              {target === "inbox" && count("inbox") > 0 ? (
                <span className="absolute left-1/2 top-1.5 ml-1.5 min-w-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
                  {count("inbox")}
                </span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn(
            "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px]",
            MORE.includes(view) ? "font-semibold text-primary" : "text-muted-foreground",
          )}
        >
          <MoreHorizontal className="size-[22px]" /> More
          {count("stale") > 0 ? (
            <span
              aria-label="Stale entries"
              className="absolute left-1/2 top-2.5 ml-2 size-2 rounded-full bg-destructive"
            />
          ) : null}
        </button>
      </nav>

      <Sheet open={moreOpen} label="More views" onClose={() => setMoreOpen(false)}>
        {MORE.map((target) => {
          const { icon: Icon, label } = VIEW_META[target];
          return (
            <button
              key={target}
              type="button"
              onClick={() => go(target)}
              className="flex h-13 w-full items-center gap-3 border-b text-base last:border-0"
            >
              <Icon className="size-5 text-muted-foreground" /> {label}
              <span className="ml-auto text-sm text-muted-foreground">{count(target)}</span>
            </button>
          );
        })}
      </Sheet>
      <div className="md:hidden">
        <Sheet open={openEntry !== undefined} label="Entry details" onClose={() => setOpenId(null)}>
          {openEntry ? <EntryFields entry={openEntry} proto={proto} /> : null}
        </Sheet>
      </div>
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

export function Sheet({
  open,
  label,
  onClose,
  children,
}: Readonly<{ open: boolean; label: string; onClose: () => void; children: React.ReactNode }>) {
  return (
    <ModalOverlay
      open={open}
      onClose={onClose}
      ariaLabel={label}
      backdropClassName="items-end justify-center md:items-start md:pt-[18vh]"
      panelClassName="proto-sheet max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl bg-background px-4 pb-8 shadow-xl md:w-[30rem] md:rounded-xl md:pb-5"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between bg-background py-2.5">
        <h2 className="text-sm font-semibold">{label}</h2>
        <CloseButton label={`Close ${label}`} onClick={onClose} />
      </div>
      {children}
    </ModalOverlay>
  );
}

function ListView({
  view,
  proto,
  openId,
  onOpen,
}: Readonly<{
  view: ProtoView;
  proto: Proto;
  openId: string | null;
  onOpen: (id: string) => void;
}>) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "date", desc: false });
  const [selected, setSelected] = useState<readonly string[]>([]);
  const rows = entriesIn(view, proto)
    .filter(
      (entry) =>
        entry.title.toLowerCase().includes(query.toLowerCase()) &&
        (area === "" || entry.area.id === area),
    )
    .sort(
      (a, b) => sortValue(a, sort.key).localeCompare(sortValue(b, sort.key)) * (sort.desc ? -1 : 1),
    );
  const picked = selected.filter((id) => rows.some((row) => row.id === id));

  function apply(patch: Partial<Entry>) {
    proto.update(picked, patch);
    setSelected([]);
  }

  return (
    <>
      <div className="sticky top-0 z-10 hidden h-12 items-center gap-2 border-b bg-background px-6 md:flex">
        {picked.length > 0 ? (
          <div role="toolbar" aria-label="Bulk actions" className="flex flex-1 items-center gap-1">
            <span className="mr-2 text-sm font-medium">{picked.length} selected</span>
            {(["done", "waiting", "someday", "dropped"] as const).map((status) => {
              const { icon: Icon, label } = STATUS_META[status];
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => apply({ status })}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm hover:bg-muted"
                >
                  <Icon className="size-3.5" /> {label}
                </button>
              );
            })}
            <select
              aria-label="Set date"
              value=""
              onChange={(event) =>
                apply({
                  date: event.target.value === "none" ? null : event.target.value,
                  time: null,
                })
              }
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="" disabled>
                Set date
              </option>
              {datePresets(proto.today).map((preset) => (
                <option key={preset.label} value={preset.date ?? "none"}>
                  {preset.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="ml-auto h-8 px-2 text-sm text-muted-foreground hover:text-foreground"
            >
              Clear selection
            </button>
          </div>
        ) : (
          <>
            <Search className="size-4 text-muted-foreground" />
            <input
              type="search"
              aria-label="Filter by title"
              placeholder="Filter by title"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-8 flex-1 bg-transparent text-sm placeholder:text-muted-foreground"
            />
            <select
              aria-label="Filter by area"
              value={area}
              onChange={(event) => setArea(event.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="">All areas</option>
              {AREAS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-muted-foreground">
          {VIEW_META[view].empty}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <table className="hidden w-full table-fixed text-sm md:table">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="w-14 pl-6">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={picked.length === rows.length}
                  onChange={(event) =>
                    setSelected(event.target.checked ? rows.map((row) => row.id) : [])
                  }
                  className="block size-4"
                />
              </th>
              <th className="w-8">
                <span className="sr-only">Done</span>
              </th>
              {COLUMNS.map((column) => (
                <th
                  key={column.key}
                  className={cn("font-medium", column.className)}
                  aria-sort={
                    sort.key === column.key ? (sort.desc && "descending") || "ascending" : "none"
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSort({ key: column.key, desc: sort.key === column.key && !sort.desc })
                    }
                    className="inline-flex h-9 items-center gap-1 hover:text-foreground"
                  >
                    {column.label}
                    {sort.key === column.key && !sort.desc ? <ArrowUp className="size-3" /> : null}
                    {sort.key === column.key && sort.desc ? <ArrowDown className="size-3" /> : null}
                  </button>
                </th>
              ))}
              <th className="hidden w-32 pr-6 font-medium xl:table-cell">Tags</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr
                key={entry.id}
                onClick={() => onOpen(entry.id)}
                className={cn(
                  "h-10 cursor-pointer border-b text-muted-foreground hover:bg-muted/60",
                  (openId === entry.id || picked.includes(entry.id)) && "bg-secondary/60",
                )}
              >
                <td className="pl-6" onClick={(event) => event.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={`Select ${entry.title}`}
                    checked={picked.includes(entry.id)}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...picked, entry.id]
                          : picked.filter((id) => id !== entry.id),
                      )
                    }
                    className="block size-4"
                  />
                </td>
                <td>
                  <DoneToggle entry={entry} proto={proto} />
                </td>
                <td className="pr-4">
                  <button
                    type="button"
                    onClick={() => onOpen(entry.id)}
                    className="flex w-full min-w-0 text-left font-medium text-foreground"
                  >
                    <EntryTitle entry={entry} />
                  </button>
                </td>
                <td>{STATUS_META[entry.status].label}</td>
                <td>{entry.area.name}</td>
                <td className="whitespace-nowrap">
                  {entry.daysOverdue ? (
                    <Overdue entry={entry} />
                  ) : (
                    entry.date && `${displayDate(entry.date, proto.today)} ${entry.time ?? ""}`
                  )}
                </td>
                <td>
                  <Deadline entry={entry} today={proto.today} />
                </td>
                <td className="hidden truncate pr-6 xl:table-cell">
                  {entry.tags.map((tag) => `#${tag.name}`).join(" ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <PhoneList entries={rows} proto={proto} onOpen={onOpen} />
    </>
  );
}

function PhoneList({
  entries,
  proto,
  onOpen,
}: Readonly<{ entries: readonly Entry[]; proto: Proto; onOpen: (id: string) => void }>) {
  return (
    <ul className="md:hidden">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start gap-3 pl-4">
          <span className="pt-4">
            <DoneToggle entry={entry} proto={proto} />
          </span>
          <button
            type="button"
            onClick={() => onOpen(entry.id)}
            className="min-w-0 flex-1 space-y-1 border-b py-3 pr-4 text-left active:bg-muted"
          >
            <EntryTitle entry={entry} className="text-base" />
            <MetaLine entry={entry} today={proto.today} />
          </button>
        </li>
      ))}
    </ul>
  );
}

type CalendarMode = "month" | "week";

function CalendarView({
  proto,
  openId,
  onOpen,
}: Readonly<{ proto: Proto; openId: string | null; onOpen: (id: string) => void }>) {
  const { today } = proto;
  const [mode, setMode] = useState<CalendarMode>("week");
  const [day, setDay] = useState(today);
  const week = weekDays(day);
  const modeSwitch = (
    <Segmented<CalendarMode>
      label="Calendar range"
      options={[
        { value: "month", label: "Month" },
        { value: "week", label: "Week" },
      ]}
      value={mode}
      onChange={setMode}
      className="ml-auto hidden md:inline-flex"
    />
  );

  return (
    <>
      {mode === "week" ? (
        <div className="hidden h-full flex-col md:flex">
          <CalendarToolbar
            title={`${format(week[0] ?? day, { day: "numeric", month: "short" })} to ${format(week[6] ?? day, { day: "numeric", month: "short", year: "numeric" })}`}
            unit="week"
            onStep={(step) => setDay(addCalendarDays(day, step * 7))}
            onToday={() => setDay(today)}
          >
            {modeSwitch}
          </CalendarToolbar>
          <WeekBoard proto={proto} day={day} openId={openId} onOpen={onOpen} />
        </div>
      ) : null}
      {/* Phones always get the month and its day list. */}
      <div className={cn("flex flex-col md:h-full", mode === "week" && "md:hidden")}>
        <MonthCalendar proto={proto} day={day} setDay={setDay} onOpen={onOpen}>
          {modeSwitch}
        </MonthCalendar>
      </div>
    </>
  );
}

function CalendarToolbar({
  title,
  unit,
  onStep,
  onToday,
  children,
}: Readonly<{
  title: string;
  unit: CalendarMode;
  onStep: (step: 1 | -1) => void;
  onToday: () => void;
  children: React.ReactNode;
}>) {
  const arrow = "flex size-10 items-center justify-center rounded-md hover:bg-muted md:size-8";
  return (
    <div className="flex items-center gap-1 px-4 py-2 md:px-6">
      <h2 className="mr-auto text-base font-semibold md:mr-3 md:text-lg">{title}</h2>
      <button
        type="button"
        aria-label={`Previous ${unit}`}
        onClick={() => onStep(-1)}
        className={arrow}
      >
        <ChevronLeft className="size-4" />
      </button>
      <button
        type="button"
        onClick={onToday}
        className="h-10 rounded-md px-3 text-sm hover:bg-muted md:h-8"
      >
        Today
      </button>
      <button type="button" aria-label={`Next ${unit}`} onClick={() => onStep(1)} className={arrow}>
        <ChevronRight className="size-4" />
      </button>
      {children}
    </div>
  );
}

function MonthCalendar({
  proto,
  day,
  setDay,
  onOpen,
  children,
}: Readonly<{
  proto: Proto;
  day: string;
  setDay: (day: string) => void;
  onOpen: (id: string) => void;
  children: React.ReactNode;
}>) {
  const { today } = proto;
  // Tapping a neighbouring month's day selects it without turning the page.
  const [month, setMonth] = useState(day.slice(0, 7));
  const active = proto.entries.filter(isActive);
  const anyDay = active.filter((entry) => entry.date === month);
  const days = monthDays(month);
  const dayItems = entriesOn(day, active);
  const { fixed, planned } = splitDay(day, dayItems);

  function jump(next: string) {
    setMonth(next);
    setDay(next === today.slice(0, 7) ? today : `${next}-01`);
  }

  return (
    <>
      <CalendarToolbar
        title={format(month, { month: "long", year: "numeric" })}
        unit="month"
        onStep={(step) => jump(addCalendarMonths(month, step))}
        onToday={() => jump(today.slice(0, 7))}
      >
        {children}
      </CalendarToolbar>
      {anyDay.length > 0 ? (
        <div className="hidden flex-wrap items-center gap-x-4 gap-y-1 px-6 pb-3 text-sm md:flex">
          <span className="text-muted-foreground">Any day this month</span>
          {anyDay.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onOpen(entry.id)}
              className="font-medium hover:text-primary"
            >
              {entry.title}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-7 px-2 text-center text-xs text-muted-foreground md:border-y md:px-0 md:text-left">
        {days.slice(0, 7).map((date) => (
          <span key={date} className="py-1.5 md:px-2.5">
            {format(date, { weekday: "short" })}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 px-2 md:flex-1 md:auto-rows-fr md:px-0">
        {days.map((date) => {
          const items = entriesOn(date, active);
          const outside = !date.startsWith(month);
          const label = `${format(date, { day: "numeric", month: "long" })}, ${items.length} entries`;
          return (
            <div
              key={date}
              className={cn(
                "min-w-0 md:min-h-24 md:border-b md:border-r md:p-1.5",
                outside && "md:bg-card",
              )}
            >
              <button
                type="button"
                aria-label={label}
                aria-pressed={day === date}
                onClick={() => setDay(date)}
                className="flex h-12 w-full flex-col items-center justify-center gap-0.5 md:h-auto md:items-start"
              >
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-sm md:size-6 md:text-xs",
                    outside && "text-muted-foreground",
                    date === day &&
                      "bg-secondary font-semibold text-secondary-foreground md:bg-transparent",
                    date === today &&
                      "bg-primary font-semibold text-primary-foreground md:bg-primary md:text-primary-foreground",
                  )}
                >
                  {Number(date.slice(8))}
                </span>
                <span
                  className={cn(
                    "size-1 rounded-full md:hidden",
                    items.length > 0 && "bg-primary",
                    items.some((entry) => entry.deadline === date) && "bg-destructive",
                  )}
                />
              </button>
              <ul className="hidden space-y-0.5 pt-1 md:block">
                {items.slice(0, 3).map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(entry.id)}
                      className={cn(
                        "flex w-full min-w-0 gap-1.5 rounded px-1.5 py-0.5 text-left text-xs",
                        entry.deadline === date && "text-destructive",
                        entry.type === "event"
                          ? "bg-secondary text-secondary-foreground"
                          : "hover:bg-muted",
                      )}
                    >
                      {entry.time ? <span className="shrink-0">{entry.time}</span> : null}
                      <span className="truncate">
                        {entry.deadline === date ? `Due: ${entry.title}` : entry.title}
                      </span>
                    </button>
                  </li>
                ))}
                {items.length > 3 ? (
                  <li className="px-1.5 text-xs text-muted-foreground">{items.length - 3} more</li>
                ) : null}
              </ul>
            </div>
          );
        })}
      </div>
      <section className="mt-2 border-t md:hidden">
        <h3 className="px-4 pt-4 text-sm font-semibold">
          {format(day, { weekday: "long", day: "numeric", month: "long" })}
        </h3>
        {fixed.length > 0 ? (
          <h4 className="px-4 pt-3 text-xs font-medium text-muted-foreground">Fixed</h4>
        ) : null}
        <PhoneList entries={fixed} proto={proto} onOpen={onOpen} />
        {planned.length > 0 ? (
          <h4 className="px-4 pt-4 text-xs font-medium text-muted-foreground">Planned</h4>
        ) : null}
        <PhoneList entries={planned} proto={proto} onOpen={onOpen} />
        {dayItems.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">Nothing planned</p>
        ) : null}
        {anyDay.length > 0 ? (
          <h3 className="px-4 pt-5 text-sm font-semibold">Any day this month</h3>
        ) : null}
        <PhoneList entries={anyDay} proto={proto} onOpen={onOpen} />
      </section>
    </>
  );
}
