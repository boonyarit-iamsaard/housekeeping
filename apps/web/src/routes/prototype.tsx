// PROTOTYPE, do not merge. Three variants of the app shell and calendar, switchable via
// `?variant=`. Question: where does the calendar belong, and what should desktop and phone feel like?
import { createFileRoute, redirect } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Monitor, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { getLocalToday } from "@/features/entries/dates";
import type { Proto, ProtoView } from "@/features/prototype/data";
import { makeEntry, sampleEntries, withSignals } from "@/features/prototype/data";
import { displayDate, STATUS_META, VIEW_META } from "@/features/prototype/meta";
import { VariantA } from "@/features/prototype/variant-a";
import { VariantB } from "@/features/prototype/variant-b";
import { VariantC } from "@/features/prototype/variant-c";
import "@/features/prototype/prototype.css";

const VARIANTS = {
  A: { name: "Workbench", Component: VariantA },
  B: { name: "Planner", Component: VariantB },
  C: { name: "Triage", Component: VariantC },
};
type VariantKey = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as VariantKey[];

interface PrototypeSearch {
  variant: VariantKey;
  view: ProtoView;
  phone?: boolean;
  embed?: boolean;
}

export const Route = createFileRoute("/prototype")({
  validateSearch: (search): PrototypeSearch => ({
    variant: KEYS.find((key) => key === search.variant) ?? "A",
    view: (Object.keys(VIEW_META) as ProtoView[]).find((view) => view === search.view) ?? "today",
    phone: search.phone === true || undefined,
    embed: search.embed === true || undefined,
  }),
  beforeLoad: () => {
    if (!import.meta.env.DEV) {
      throw redirect({ to: "/" });
    }
  },
  component: PrototypePage,
});

function describe(patch: Readonly<Partial<Entry>>, today: string): string | null {
  if (patch.status && patch.status !== "open") {
    return `Moved to ${STATUS_META[patch.status].label}`;
  }
  if (patch.date !== undefined) {
    return patch.date === null ? "Date cleared" : `Planned for ${displayDate(patch.date, today)}`;
  }
  return patch.status ? "Reopened" : null;
}

function PrototypePage() {
  const { variant, view, phone, embed } = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = getLocalToday();
  const [entries, setEntries] = useState(() => sampleEntries(today));
  const [toast, setToast] = useState<{ text: string; previous: Entry[] } | null>(null);
  const { Component } = VARIANTS[variant];

  const proto: Proto = {
    entries: entries.map((entry) => withSignals(entry, today)),
    today,
    view,
    setView: (next) =>
      void navigate({ search: (prev) => ({ ...prev, view: next }), replace: true }),
    update: (ids, patch) => {
      const text = describe(patch, today);
      if (text) {
        setToast({
          text: ids.length > 1 ? `${text}: ${ids.length} entries` : text,
          previous: entries,
        });
      }
      setEntries(entries.map((entry) => (ids.includes(entry.id) ? { ...entry, ...patch } : entry)));
    },
    add: (fields) => {
      setToast({
        text: fields.date ? `Added for ${displayDate(fields.date, today)}` : "Added",
        previous: entries,
      });
      setEntries([makeEntry(fields), ...entries]);
    },
  };

  useEffect(() => {
    if (!toast) {
      return undefined;
    }
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function cycle(offset: number) {
    const next = KEYS[(KEYS.indexOf(variant) + offset + KEYS.length) % KEYS.length] ?? "A";
    void navigate({ search: (prev) => ({ ...prev, variant: next }), replace: true });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const typing = (event.target as HTMLElement).closest("input, textarea, select");
      if (!embed && !typing && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        cycle(event.key === "ArrowLeft" ? -1 : 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex h-dvh flex-col">
      {embed ? null : (
        <div className="flex h-10 shrink-0 items-center justify-center gap-2 bg-black text-xs text-white">
          <button
            type="button"
            aria-label="Previous variant"
            onClick={() => cycle(-1)}
            className="flex size-10 items-center justify-center"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="w-36 text-center font-medium">
            {variant} ({VARIANTS[variant].name})
          </span>
          <button
            type="button"
            aria-label="Next variant"
            onClick={() => cycle(1)}
            className="flex size-10 items-center justify-center"
          >
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              void navigate({
                search: (prev) => ({ ...prev, phone: phone ? undefined : true }),
                replace: true,
              })
            }
            className="hidden h-7 items-center gap-1.5 rounded border border-white/40 px-2.5 md:flex"
          >
            {phone ? <Monitor className="size-3.5" /> : <Smartphone className="size-3.5" />}
            {phone ? "Show desktop" : "Show phone"}
          </button>
        </div>
      )}
      {phone ? (
        <div className="flex min-h-0 flex-1 items-center justify-center bg-neutral-300 p-4 dark:bg-neutral-800">
          <iframe
            key={variant}
            title="Phone preview"
            src={`/prototype?variant=${variant}&view=${view}&embed=true`}
            className="h-full max-h-[844px] w-[390px] rounded-3xl bg-white shadow-xl"
          />
        </div>
      ) : (
        <div className="proto relative min-h-0 flex-1 overflow-hidden bg-background text-foreground">
          <Component key={variant} proto={proto} />
          {toast ? (
            <div
              role="status"
              className="proto-sheet absolute bottom-24 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-lg bg-foreground py-1.5 pl-4 pr-1.5 text-sm text-background shadow-lg md:bottom-16"
            >
              {toast.text}
              <button
                type="button"
                onClick={() => {
                  setEntries(toast.previous);
                  setToast(null);
                }}
                className="h-8 rounded-md px-2.5 font-semibold hover:bg-background/15"
              >
                Undo
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
