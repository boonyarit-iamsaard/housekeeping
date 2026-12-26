import { useState } from "react";
import { EntryDetailSheet } from "./entry-detail-sheet";
import { EntryRow } from "./entry-row";
import { LoadMoreButton } from "./load-more-button";
import type { EntryView } from "./queries";
import { useEntriesQuery } from "./queries";
import type { QuickCaptureStatus } from "./quick-capture";
import { QuickCapture } from "./quick-capture";
import { ViewFilters } from "./view-filters";

export interface EntryListQuickCaptureConfig {
  defaultDate: string | null;
  defaultStatus?: QuickCaptureStatus;
  placeholder: string;
}

export interface EntryListViewProps {
  view: EntryView;
  title: string;
  subtitle: string;
  quickCapture?: EntryListQuickCaptureConfig;
  errorFallback: string;
  emptyMessage: string;
  listAriaLabel: string;
  today?: string;
}

export function EntryListView({
  view,
  title,
  subtitle,
  quickCapture,
  errorFallback,
  emptyMessage,
  listAriaLabel,
  today,
}: Readonly<EntryListViewProps>) {
  const [areaId, setAreaId] = useState("");
  const [tagId, setTagId] = useState("");
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  const {
    data: entries = [],
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useEntriesQuery(view, {
    today,
    areaId: areaId || undefined,
    tagId: tagId || undefined,
  });

  const selectedEntry =
    selectedEntryId === null
      ? null
      : (entries.find((entry) => entry.id === selectedEntryId) ?? null);
  const hasActiveFilters = areaId.length > 0 || tagId.length > 0;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </header>

      {quickCapture ? (
        <QuickCapture
          defaultDate={quickCapture.defaultDate}
          defaultStatus={quickCapture.defaultStatus}
          placeholder={quickCapture.placeholder}
        />
      ) : null}

      <ViewFilters areaId={areaId} tagId={tagId} onAreaChange={setAreaId} onTagChange={setTagId} />

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : errorFallback}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}
      {!isLoading && entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {hasActiveFilters ? "No entries match your filters." : emptyMessage}
        </p>
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <div className="space-y-4">
          <ul className="space-y-2" aria-label={listAriaLabel}>
            {entries.map((entry) => (
              <li key={entry.id}>
                <EntryRow entry={entry} onSelect={(selected) => setSelectedEntryId(selected.id)} />
              </li>
            ))}
          </ul>

          {hasNextPage ? (
            <LoadMoreButton isLoading={isFetchingNextPage} onLoadMore={() => fetchNextPage()} />
          ) : null}
        </div>
      ) : null}

      <EntryDetailSheet entry={selectedEntry} onClose={() => setSelectedEntryId(null)} />
    </div>
  );
}
