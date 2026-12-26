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
  subtitle: string;
  quickCapture?: EntryListQuickCaptureConfig;
  errorFallback: string;
  emptyMessage: string;
  listAriaLabel: string;
  today?: string;
}

export function EntryListView({
  view,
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
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <p className="text-sm text-muted-foreground">{subtitle}</p>

        {quickCapture ? (
          <QuickCapture
            defaultDate={quickCapture.defaultDate}
            defaultStatus={quickCapture.defaultStatus}
            placeholder={quickCapture.placeholder}
          />
        ) : null}

        <ViewFilters
          areaId={areaId}
          tagId={tagId}
          onAreaChange={setAreaId}
          onTagChange={setTagId}
        />
      </div>

      {error ? (
        <p className="px-4 pt-4 text-sm text-destructive md:px-6">
          {error instanceof Error ? error.message : errorFallback}
        </p>
      ) : null}

      {isLoading ? (
        <p className="px-4 pt-4 text-sm text-muted-foreground md:px-6">Loading...</p>
      ) : null}
      {!isLoading && entries.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-muted-foreground">
          {hasActiveFilters ? "No entries match your filters." : emptyMessage}
        </p>
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <div className="space-y-4 pb-4">
          <ul aria-label={listAriaLabel}>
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
