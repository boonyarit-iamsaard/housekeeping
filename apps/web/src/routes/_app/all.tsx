import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/core/ui/cn";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { EntryResults } from "@/features/entries/entry-results";
import type { AllStatusFilter } from "@/features/entries/queries";
import { useAllEntriesInfiniteQuery } from "@/features/entries/queries";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { ViewFilters } from "@/features/entries/view-filters";
import type { AllEntriesSearch } from "@/features/entries/view-search";
import { MAX_SEARCH_LENGTH, validateAllEntriesSearch } from "@/features/entries/view-search";
import { ListEmpty, ListLoadError, ListSkeleton } from "@/features/entries/view-status";

export const Route = createFileRoute("/_app/all")({
  validateSearch: validateAllEntriesSearch,
  component: AllPage,
});

type StatusPreset = "all" | AllStatusFilter;

const STATUS_PRESETS: readonly { value: StatusPreset; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "done", label: "Done" },
  { value: "dropped", label: "Dropped" },
];

function AllPage() {
  const { q, status, type, areaId, tagId } = Route.useSearch();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [searchInput, setSearchInput] = useState(q ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  // The search text this page last put in the address, to tell it from a Back or a nav link.
  const writtenQ = useRef(q);
  const { openEntryId, openEntry } = useOpenEntry();

  function updateSearch(patch: Readonly<AllEntriesSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  function clearAllFilters() {
    setSearchInput("");
    updateSearch({
      q: undefined,
      status: undefined,
      type: undefined,
      areaId: undefined,
      tagId: undefined,
    });
  }

  useEffect(() => {
    if (q !== writtenQ.current) {
      writtenQ.current = q;
      setSearchInput(q ?? "");
    }
  }, [q]);

  useEffect(() => {
    const nextQ = searchInput.trim() || undefined;
    if (nextQ === writtenQ.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      writtenQ.current = nextQ;
      void navigate({ to: ".", search: (prev) => ({ ...prev, q: nextQ }), replace: true });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput, navigate]);

  const query = useAllEntriesInfiniteQuery({
    q,
    status,
    type,
    areaId,
    tagId,
  });
  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  const entries = data?.pages.flatMap((page) => page.items) ?? [];
  const secondaryFilterCount =
    (type !== undefined ? 1 : 0) + (areaId !== undefined ? 1 : 0) + (tagId !== undefined ? 1 : 0);
  const hasFilters =
    searchInput.trim().length > 0 || status !== undefined || secondaryFilterCount > 0;

  const secondaryFilters = (
    <>
      <Select
        aria-label="Filter by type"
        value={type ?? ""}
        onChange={(event) => {
          const { value } = event.target;
          updateSearch({
            type: value === "task" || value === "event" || value === "note" ? value : undefined,
          });
        }}
        className="h-10 w-auto md:h-8"
      >
        <option value="">All types</option>
        <option value="task">Task</option>
        <option value="event">Event</option>
        <option value="note">Note</option>
      </Select>

      <ViewFilters
        areaId={areaId ?? ""}
        tagId={tagId ?? ""}
        onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
        onTagChange={(next) => updateSearch({ tagId: next || undefined })}
        showClear={false}
      />
    </>
  );

  const clearButton = hasFilters ? (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="min-h-10 md:min-h-8"
      onClick={clearAllFilters}
    >
      <X className="size-3.5" aria-hidden="true" />
      Clear filters
    </Button>
  ) : null;

  return (
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <p className="text-sm text-muted-foreground">Search and browse every entry.</p>

        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search entries"
            value={searchInput}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search title and body..."
            className="h-11 rounded-lg pl-9 pr-10 md:h-10"
          />
          {searchInput.length > 0 ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchInput("");
                updateSearch({ q: undefined });
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground after:absolute after:-inset-2 hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="space-y-2.5 md:flex md:flex-wrap md:items-center md:gap-2 md:space-y-0">
          <div role="group" aria-label="Status filter" className="flex flex-wrap gap-1.5">
            {STATUS_PRESETS.map((preset) => {
              const isActive = (status ?? "all") === preset.value;
              return (
                <Button
                  key={preset.value}
                  type="button"
                  size="sm"
                  variant={isActive ? "ghost" : "outline"}
                  aria-pressed={isActive}
                  onClick={() =>
                    updateSearch({ status: preset.value === "all" ? undefined : preset.value })
                  }
                  className={cn(
                    "min-h-10 rounded-full px-3.5 md:min-h-8 md:px-3",
                    isActive && "tint border border-primary/45 font-bold hover:opacity-95",
                  )}
                >
                  {preset.label}
                </Button>
              );
            })}
          </div>

          {isDesktop ? (
            <>
              {secondaryFilters}
              {clearButton}
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen((open) => !open)}
                  className={cn(
                    "min-h-10 gap-1.5",
                    (filtersOpen || secondaryFilterCount > 0) && "tint border-primary/45 font-bold",
                  )}
                >
                  <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                  Filters{secondaryFilterCount > 0 ? ` (${secondaryFilterCount})` : ""}
                </Button>
                {clearButton}
              </div>
              {filtersOpen ? (
                <div className="flex flex-wrap items-center gap-2">{secondaryFilters}</div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {error !== null && !query.isFetchNextPageError ? (
        <div className="mx-3 mt-3 lg:mx-6">
          <ListLoadError
            isFetching={query.isFetching}
            isFetchNextPageError={query.isFetchNextPageError}
            fetchNextPage={() => query.fetchNextPage()}
            refetch={() => query.refetch()}
          >
            {error instanceof Error ? error.message : "Could not load entries."}
          </ListLoadError>
        </div>
      ) : null}

      {isLoading ? <ListSkeleton label="All entries" /> : null}

      {!isLoading && error === null && entries.length === 0 ? (
        <ListEmpty
          heading={hasFilters ? "No entries match your filters." : "No entries yet."}
          hint={
            hasFilters
              ? "Clear the search or filters to see every entry."
              : "Capture your first entry with the button above."
          }
          onClearFilters={hasFilters ? clearAllFilters : undefined}
        />
      ) : null}

      {!isLoading && entries.length > 0 ? (
        <>
          <EntryResults
            entries={entries}
            label="All entries"
            openEntryId={openEntryId}
            onOpenEntry={openEntry}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
          />
          {error !== null && query.isFetchNextPageError ? (
            <div className="mx-3 mb-4 lg:mx-6">
              <ListLoadError
                isFetching={query.isFetching}
                isFetchNextPageError={query.isFetchNextPageError}
                fetchNextPage={() => query.fetchNextPage()}
                refetch={() => query.refetch()}
              >
                {error instanceof Error ? error.message : "Could not load entries."}
              </ListLoadError>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
