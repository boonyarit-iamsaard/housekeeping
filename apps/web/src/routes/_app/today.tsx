import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { formatDisplayDate, getLocalToday } from "@/features/entries/dates";
import { EntryDetailSheet } from "@/features/entries/entry-detail-sheet";
import { EntryRow } from "@/features/entries/entry-row";
import { useEntriesQuery } from "@/features/entries/queries";
import { QuickCapture } from "@/features/entries/quick-capture";

export const Route = createFileRoute("/_app/today")({
  component: TodayPage,
});

function TodayPage() {
  const today = getLocalToday();
  const { data: entries = [], isLoading, error } = useEntriesQuery("today", today);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
        <p className="text-sm text-muted-foreground">{formatDisplayDate(today)}</p>
      </header>

      <QuickCapture defaultDate={today} placeholder="Add a task for today..." />

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load today's entries."}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}
      {!isLoading && entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nothing planned for today. Add an entry above to get started.
        </p>
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <ul className="space-y-2" aria-label="Today entries">
          {entries.map((entry) => (
            <li key={entry.id}>
              <EntryRow entry={entry} onSelect={setSelectedEntry} />
            </li>
          ))}
        </ul>
      ) : null}

      <EntryDetailSheet entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
