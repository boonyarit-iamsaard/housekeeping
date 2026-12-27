import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EntryResults } from "@/features/entries/entry-results";
import type { AllStatusFilter } from "@/features/entries/queries";
import { useAllEntriesInfiniteQuery } from "@/features/entries/queries";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { ViewFilters } from "@/features/entries/view-filters";
import type { AllEntriesSearch } from "@/features/entries/view-search";
import { MAX_SEARCH_LENGTH, validateAllEntriesSearch } from "@/features/entries/view-search";
import { ViewStatus } from "@/features/entries/view-status";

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
  const [searchInput, setSearchInput] = useState(q ?? "");
  // The search text this page last put in the address, to tell it from a Back or a nav link.
  const writtenQ = useRef(q);
  const { openEntryId, openEntry } = useOpenEntry();

  function updateSearch(patch: Readonly<AllEntriesSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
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

  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useAllEntriesInfiniteQuery({
      q,
      status,
      type,
      areaId,
      tagId,
    });

  const entries = data?.pages.flatMap((page) => page.items) ?? [];
  const hasFilters =
    searchInput.trim().length > 0 ||
    status !== undefined ||
    type !== undefined ||
    areaId !== undefined ||
    tagId !== undefined;

  return (
    <div>
      <div className="space-y-4 border-b px-4 pb-4 md:px-6 md:pt-4">
        <p className="text-sm text-muted-foreground">Search and browse every entry.</p>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search entries"
            value={searchInput}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search title and body..."
            className="pl-9 pr-9"
          />
          {searchInput.length > 0 ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchInput("");
                updateSearch({ q: undefined });
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Status filter" className="flex flex-wrap gap-1.5">
            {STATUS_PRESETS.map((preset) => (
              <Button
                key={preset.value}
                type="button"
                size="sm"
                variant={(status ?? "all") === preset.value ? "default" : "outline"}
                aria-pressed={(status ?? "all") === preset.value}
                onClick={() =>
                  updateSearch({ status: preset.value === "all" ? undefined : preset.value })
                }
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <Select
            aria-label="Filter by type"
            value={type ?? ""}
            onChange={(event) => {
              const { value } = event.target;
              updateSearch({
                type: value === "task" || value === "event" || value === "note" ? value : undefined,
              });
            }}
            className="h-8 w-auto"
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

          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                updateSearch({
                  q: undefined,
                  status: undefined,
                  type: undefined,
                  areaId: undefined,
                  tagId: undefined,
                });
              }}
            >
              <X className="size-3.5" />
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      <ViewStatus error={error} errorFallback="Could not load entries." isLoading={isLoading} />

      {!isLoading && entries.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-muted-foreground">
          {hasFilters ? "No entries match your filters." : "No entries yet."}
        </p>
      ) : null}

      {!isLoading && entries.length > 0 ? (
        <EntryResults
          entries={entries}
          label="All entries"
          openEntryId={openEntryId}
          onOpenEntry={openEntry}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={() => void fetchNextPage()}
        />
      ) : null}
    </div>
  );
}
