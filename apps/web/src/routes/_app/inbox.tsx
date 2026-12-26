import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { EntryDetailSheet } from "@/features/entries/entry-detail-sheet";
import { EntryRow } from "@/features/entries/entry-row";
import { useEntriesQuery } from "@/features/entries/queries";
import { QuickCapture } from "@/features/entries/quick-capture";
import { ViewFilters } from "@/features/entries/view-filters";

export const Route = createFileRoute("/_app/inbox")({
  component: InboxPage,
});

function InboxPage() {
  const [areaId, setAreaId] = useState("");
  const [tagId, setTagId] = useState("");
  const {
    data: entries = [],
    isLoading,
    error,
  } = useEntriesQuery("inbox", {
    areaId: areaId || undefined,
    tagId: tagId || undefined,
  });
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
        <p className="text-sm text-muted-foreground">Undated open entries awaiting triage.</p>
      </header>

      <QuickCapture defaultDate={null} placeholder="Capture a fleeting thought..." />

      <ViewFilters areaId={areaId} tagId={tagId} onAreaChange={setAreaId} onTagChange={setTagId} />

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load Inbox."}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}
      {!isLoading && entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Inbox is empty.
        </p>
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <ul className="space-y-2" aria-label="Inbox entries">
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
