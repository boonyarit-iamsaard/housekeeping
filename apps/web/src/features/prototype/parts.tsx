// PROTOTYPE: pieces shared by all variants. Each variant still owns its layout.
import { buildFutureLogMonths, isDeadlineUrgent } from "@housekeeping/domain/entry";
import { Calendar, Check, FileText, Flag, X } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import type { Entry, EntryStatus } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import type { Proto } from "./data";
import { AREAS, format, isMonthDate } from "./data";
import { datePresets, displayDate, STATUS_META } from "./meta";

export function DoneToggle({ entry, proto }: Readonly<{ entry: Entry; proto: Proto }>) {
  const done = entry.status === "done";
  return (
    <button
      type="button"
      aria-label={done ? `Reopen ${entry.title}` : `Mark ${entry.title} done`}
      onClick={(event) => {
        event.stopPropagation();
        proto.update([entry.id], { status: done ? "open" : "done" });
      }}
      className="group/done -m-2.5 flex size-10 shrink-0 items-center justify-center"
    >
      <span
        className={cn(
          "flex size-[18px] items-center justify-center rounded-full border-[1.5px] transition-colors",
          done
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/60 text-transparent group-hover/done:border-primary group-hover/done:text-primary",
        )}
      >
        <Check className="size-3" strokeWidth={3} />
      </span>
    </button>
  );
}

export function EntryTitle({ entry, className }: Readonly<{ entry: Entry; className?: string }>) {
  const closed = entry.status === "done" || entry.status === "dropped";
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
      {entry.type === "event" ? (
        <Calendar className="size-3.5 shrink-0 text-primary" aria-label="Event" />
      ) : null}
      {entry.type === "note" ? (
        <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-label="Note" />
      ) : null}
      <span className={cn("truncate", closed && "text-muted-foreground line-through")}>
        {entry.title}
      </span>
    </span>
  );
}

export function Deadline({ entry, today }: Readonly<{ entry: Entry; today: string }>) {
  if (entry.deadline === null) {
    return null;
  }
  const urgent = isDeadlineUrgent({ status: entry.status, deadline: entry.deadline, today });
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap",
        urgent && "font-medium text-destructive",
      )}
    >
      <Flag className="size-3" aria-label="Deadline" />
      {displayDate(entry.deadline, today)}
    </span>
  );
}

export function Overdue({ entry }: Readonly<{ entry: Entry }>) {
  if (!entry.daysOverdue) {
    return null;
  }
  return (
    <span className={cn("whitespace-nowrap", entry.isStale && "font-medium text-destructive")}>
      {entry.daysOverdue}d overdue
    </span>
  );
}

export function MetaLine({ entry, today }: Readonly<{ entry: Entry; today: string }>) {
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
      {entry.time ? <span className="font-medium text-foreground">{entry.time}</span> : null}
      {entry.date !== null && entry.date !== today && !entry.daysOverdue ? (
        <span>{displayDate(entry.date, today)}</span>
      ) : null}
      <Overdue entry={entry} />
      <Deadline entry={entry} today={today} />
      {entry.status === "open" ? null : <span>{STATUS_META[entry.status].label}</span>}
      <span>{entry.area.name}</span>
      {entry.tags.map((tag) => (
        <span key={tag.id}>#{tag.name}</span>
      ))}
    </span>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: Readonly<{
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex rounded-lg bg-muted p-0.5", className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "min-h-8 flex-1 whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors",
            option.value === value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const FIELD = "h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm";

function Field({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function EntryFields({ entry, proto }: Readonly<{ entry: Entry; proto: Proto }>) {
  const set = (patch: Partial<Entry>) => proto.update([entry.id], patch);
  return (
    <div className="space-y-5">
      <textarea
        aria-label="Title"
        rows={2}
        value={entry.title}
        onChange={(event) => set({ title: event.target.value })}
        className="field-sizing-content w-full resize-none bg-transparent text-xl font-semibold leading-snug tracking-tight"
      />
      <div role="group" aria-label="Status" className="flex flex-wrap gap-1.5">
        {(Object.keys(STATUS_META) as EntryStatus[]).map((status) => {
          const Icon = STATUS_META[status].icon;
          return (
            <button
              key={status}
              type="button"
              aria-pressed={entry.status === status}
              onClick={() => set({ status })}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium",
                entry.status === status
                  ? "border-transparent bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-3.5" />
              {STATUS_META[status].label}
            </button>
          );
        })}
      </div>
      <div className="space-y-2">
        <Field
          label={
            isMonthDate(entry.date) && entry.date
              ? `Date (sometime in ${displayDate(entry.date, proto.today)})`
              : "Date"
          }
        >
          <input
            type="date"
            className={FIELD}
            value={isMonthDate(entry.date) ? "" : (entry.date ?? "")}
            onChange={(event) => set({ date: event.target.value || null })}
          />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {datePresets(proto.today).map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                set({ date: preset.date, time: preset.date?.length === 10 ? entry.time : null })
              }
              className="h-7 rounded-md bg-muted px-2 text-xs hover:bg-secondary hover:text-secondary-foreground"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Deadline">
          <input
            type="date"
            className={FIELD}
            value={entry.deadline ?? ""}
            onChange={(event) => set({ deadline: event.target.value || null })}
          />
        </Field>
        <Field label="Area">
          <select
            className={FIELD}
            value={entry.area.id}
            onChange={(event) =>
              set({ area: AREAS.find((area) => area.id === event.target.value) ?? entry.area })
            }
          >
            {AREAS.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Body">
        <textarea
          rows={5}
          value={entry.body}
          placeholder="Add details"
          onChange={(event) => set({ body: event.target.value })}
          className="w-full rounded-md border border-input bg-background p-2.5 text-sm placeholder:text-muted-foreground"
        />
      </Field>
    </div>
  );
}

export function CloseButton({ label, onClick }: Readonly<{ label: string; onClick: () => void }>) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <X className="size-4" />
    </button>
  );
}

export function Capture({
  proto,
  defaults,
  placeholder,
  autoFocus,
  onAdded,
}: Readonly<{
  proto: Proto;
  defaults?: Partial<Entry>;
  placeholder: string;
  autoFocus?: boolean;
  onAdded?: () => void;
}>) {
  const [title, setTitle] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (title.trim()) {
          proto.add({ ...defaults, title: title.trim() });
          setTitle("");
          onAdded?.();
        }
      }}
    >
      <input
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus={autoFocus}
        aria-label={placeholder}
        placeholder={placeholder}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base placeholder:text-muted-foreground md:h-9 md:text-sm"
      />
      <button
        type="submit"
        disabled={!title.trim()}
        className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50 md:h-9"
      >
        Add
      </button>
    </form>
  );
}

/** Month-grouped list: today's Future Log, restyled. */
export function FutureLogList({
  proto,
  onOpen,
}: Readonly<{ proto: Proto; onOpen: (id: string) => void }>) {
  const { today } = proto;
  const planned = proto.entries.filter(
    (entry) => entry.date !== null && (entry.status === "open" || entry.status === "waiting"),
  );
  const months = buildFutureLogMonths({ today, entryDates: planned.map((entry) => entry.date) });
  return (
    <div className="divide-y">
      {months.map((month) => {
        const items = planned
          .filter((entry) => entry.date?.startsWith(month))
          .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
        return (
          <section key={month} className="grid gap-x-6 px-4 py-4 md:grid-cols-[9rem_1fr] md:px-6">
            <h2 className="pb-1 text-sm font-semibold md:pt-2">
              {format(month, { month: "long", year: "numeric" })}
            </h2>
            {items.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">Nothing planned</p>
            ) : (
              <ul>
                {items.map((entry) => (
                  <li key={entry.id} className="flex min-h-11 items-center gap-3 md:min-h-9">
                    <DoneToggle entry={entry} proto={proto} />
                    <button
                      type="button"
                      onClick={() => onOpen(entry.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1.5 text-left text-sm hover:text-primary"
                    >
                      <span className="w-14 shrink-0 text-xs text-muted-foreground">
                        {entry.date && !isMonthDate(entry.date)
                          ? format(entry.date, { weekday: "short", day: "numeric" })
                          : "Any day"}
                      </span>
                      <EntryTitle entry={entry} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
