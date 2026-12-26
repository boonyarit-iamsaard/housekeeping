import { createFileRoute } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Entry, EntryType } from "@/core/api/generated/types.gen";
import { EntryDetailSheet } from "@/features/entries/entry-detail-sheet";
import { EntryRow } from "@/features/entries/entry-row";
import {
  useAllEntriesInfiniteQuery,
  useAreasQuery,
  useTagsQuery,
} from "@/features/entries/queries";

export const Route = createFileRoute("/_app/all")({
  component: AllPage,
});

type StatusPreset = "all" | "active" | "done" | "dropped";

const STATUS_PRESETS: readonly { value: StatusPreset; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "done", label: "Done" },
  { value: "dropped", label: "Dropped" },
];

function AllPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [statusPreset, setStatusPreset] = useState<StatusPreset>("all");
  const [typeFilter, setTypeFilter] = useState<EntryType | "">("");
  const [areaId, setAreaId] = useState("");
  const [tagId, setTagId] = useState("");
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  const { data: areas = [] } = useAreasQuery();
  const { data: tags = [] } = useTagsQuery();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useAllEntriesInfiniteQuery({
      q: debouncedQ,
      status: statusPreset === "all" ? undefined : statusPreset,
      type: typeFilter === "" ? undefined : typeFilter,
      areaId: areaId || undefined,
      tagId: tagId || undefined,
    });

  const entries = data?.pages.flatMap((page) => page.items) ?? [];
  const hasFilters =
    searchInput.trim().length > 0 ||
    statusPreset !== "all" ||
    typeFilter !== "" ||
    areaId.length > 0 ||
    tagId.length > 0;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">All</h1>
        <p className="text-sm text-muted-foreground">Search and browse every entry.</p>
      </header>

      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search entries"
            value={searchInput}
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
                setDebouncedQ("");
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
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
                variant={statusPreset === preset.value ? "default" : "outline"}
                aria-pressed={statusPreset === preset.value}
                onClick={() => setStatusPreset(preset.value)}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "" || value === "task" || value === "event" || value === "note") {
                setTypeFilter(value);
              }
            }}
            className="h-8 rounded-md border border-input bg-card px-2.5 text-xs"
          >
            <option value="">All types</option>
            <option value="task">Task</option>
            <option value="event">Event</option>
            <option value="note">Note</option>
          </select>

          <select
            aria-label="Filter by area"
            value={areaId}
            onChange={(event) => setAreaId(event.target.value)}
            className="h-8 rounded-md border border-input bg-card px-2.5 text-xs"
          >
            <option value="">All areas</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by tag"
            value={tagId}
            onChange={(event) => setTagId(event.target.value)}
            className="h-8 rounded-md border border-input bg-card px-2.5 text-xs"
          >
            <option value="">All tags</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                #{tag.name}
              </option>
            ))}
          </select>

          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                setDebouncedQ("");
                setStatusPreset("all");
                setTypeFilter("");
                setAreaId("");
                setTagId("");
              }}
            >
              <X className="size-3.5" />
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load entries."}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}

      {!isLoading && entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {hasFilters ? "No entries match your filters." : "No entries yet."}
        </p>
      ) : null}

      {!isLoading && entries.length > 0 ? (
        <div className="space-y-4">
          <ul className="space-y-2" aria-label="All entries">
            {entries.map((entry) => (
              <li key={entry.id}>
                <EntryRow entry={entry} onSelect={setSelectedEntry} />
              </li>
            ))}
          </ul>

          {hasNextPage ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? "Loading more..." : "Load more"}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <EntryDetailSheet entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
