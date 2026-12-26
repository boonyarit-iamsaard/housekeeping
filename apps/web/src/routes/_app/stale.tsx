import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { getLocalToday } from "@/features/entries/dates";
import { EntryDetailSheet } from "@/features/entries/entry-detail-sheet";
import { EntryRow } from "@/features/entries/entry-row";
import { useEntriesQuery } from "@/features/entries/queries";
import { ViewFilters } from "@/features/entries/view-filters";

export const Route = createFileRoute("/_app/stale")({
  component: StalePage,
});

function StalePage() {
  const today = getLocalToday();
  const [areaId, setAreaId] = useState("");
  const [tagId, setTagId] = useState("");
  const {
    data: entries = [],
    isLoading,
    error,
  } = useEntriesQuery("stale", {
    today,
    areaId: areaId || undefined,
    tagId: tagId || undefined,
  });
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Stale</h1>
        <p className="text-sm text-muted-foreground">
          Open tasks and events more than 7 days overdue. Re-date or drop them.
        </p>
      </header>

      <ViewFilters areaId={areaId} tagId={tagId} onAreaChange={setAreaId} onTagChange={setTagId} />

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load Stale entries."}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}
      {!isLoading && entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No stale entries. Everything overdue is within 7 days.
        </p>
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <ul className="space-y-2" aria-label="Stale entries">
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
