import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { EntryDetailSheet } from "@/features/entries/entry-detail-sheet";
import { EntryRow } from "@/features/entries/entry-row";
import { useEntriesQuery } from "@/features/entries/queries";
import { QuickCapture } from "@/features/entries/quick-capture";
import { ViewFilters } from "@/features/entries/view-filters";

export const Route = createFileRoute("/_app/waiting")({
  component: WaitingPage,
});

function WaitingPage() {
  const [areaId, setAreaId] = useState("");
  const [tagId, setTagId] = useState("");
  const {
    data: entries = [],
    isLoading,
    error,
  } = useEntriesQuery("waiting", {
    areaId: areaId || undefined,
    tagId: tagId || undefined,
  });
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Waiting</h1>
        <p className="text-sm text-muted-foreground">Entries blocked on someone or something.</p>
      </header>

      <QuickCapture
        defaultDate={null}
        defaultStatus="waiting"
        placeholder="Add a waiting entry..."
      />

      <ViewFilters areaId={areaId} tagId={tagId} onAreaChange={setAreaId} onTagChange={setTagId} />

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load Waiting entries."}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}
      {!isLoading && entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nothing waiting right now.
        </p>
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <ul className="space-y-2" aria-label="Waiting entries">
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
