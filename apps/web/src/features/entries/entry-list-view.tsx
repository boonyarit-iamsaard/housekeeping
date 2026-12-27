import { useNavigate } from "@tanstack/react-router";
import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EntryResults } from "./entry-results";
import type { EntryView } from "./queries";
import { useEntriesQuery } from "./queries";
import type { QuickCaptureStatus } from "./quick-capture";
import { QuickCapture } from "./quick-capture";
import { useOpenEntry } from "./use-open-entry";
import { ViewFilters } from "./view-filters";
import type { EntryListSearch } from "./view-search";
import { toEntrySort } from "./view-search";
import { ViewStatus } from "./view-status";

export interface EntryListQuickCaptureConfig {
  defaultDate: string | null;
  defaultStatus?: QuickCaptureStatus;
  placeholder: string;
}

export interface EntryListViewProps {
  view: EntryView;
  search: EntryListSearch;
  subtitle: string;
  quickCapture?: EntryListQuickCaptureConfig;
  errorFallback: string;
  emptyMessage: string;
  listAriaLabel: string;
  today?: string;
}

export function EntryListView({
  view,
  search,
  subtitle,
  quickCapture,
  errorFallback,
  emptyMessage,
  listAriaLabel,
  today,
}: Readonly<EntryListViewProps>) {
  const { areaId, tagId } = search;
  const sort = toEntrySort(search);
  const navigate = useNavigate();
  const { openEntryId, openEntry } = useOpenEntry();

  const {
    data: entries = [],
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useEntriesQuery(view, {
    today,
    areaId,
    tagId,
    sort,
  });

  const hasActiveFilters = areaId !== undefined || tagId !== undefined;

  function updateSearch(patch: Readonly<EntryListSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  return (
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <p className="text-sm text-muted-foreground">{subtitle}</p>

        {quickCapture ? (
          <QuickCapture
            defaultDate={quickCapture.defaultDate}
            defaultStatus={quickCapture.defaultStatus}
            filter={{ areaId, tagId }}
            placeholder={quickCapture.placeholder}
          />
        ) : null}

        <div className="flex flex-wrap items-center gap-2 *:min-w-0">
          <ViewFilters
            areaId={areaId ?? ""}
            tagId={tagId ?? ""}
            onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
            onTagChange={(next) => updateSearch({ tagId: next || undefined })}
          />

          {sort !== undefined ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => updateSearch({ sort: undefined, direction: undefined })}
            >
              <ArrowUpDown className="size-3.5" />
              Default order
            </Button>
          ) : null}
        </div>
      </div>

      <ViewStatus error={error} errorFallback={errorFallback} isLoading={isLoading} />
      {!isLoading && entries.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-muted-foreground">
          {hasActiveFilters ? "No entries match your filters." : emptyMessage}
        </p>
      ) : null}
      {!isLoading && entries.length > 0 ? (
        <EntryResults
          entries={entries}
          label={listAriaLabel}
          openEntryId={openEntryId}
          onOpenEntry={openEntry}
          sort={sort}
          onSortChange={(next) => updateSearch({ sort: next.column, direction: next.direction })}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={() => void fetchNextPage()}
        />
      ) : null}
    </div>
  );
}
