import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { PageIntro } from "@/components/ui/page-intro";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useReportPageHeadingCount } from "@/core/ui/page-heading-count";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { EntryResults } from "@/features/entries/entry-results";
import type { AllStatusFilter } from "@/features/entries/queries";
import { useAllEntriesInfiniteQuery } from "@/features/entries/queries";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import {
  ClearFiltersButton,
  FILTER_SELECT_CLASS,
  ViewFilters,
} from "@/features/entries/view-filters";
import type { AllEntriesSearch } from "@/features/entries/view-search";
import { MAX_SEARCH_LENGTH, validateAllEntriesSearch } from "@/features/entries/view-search";
import { ListEmpty, ListLoadError, ListSkeleton } from "@/features/entries/view-status";
import { focusFirstToolbarControl } from "@/features/entries/toolbar-fit";
import { ViewToolbar } from "@/features/entries/view-toolbar";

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

const TYPE_FILTER_ITEMS = [
  { value: "", label: "All types" },
  { value: "task", label: "Task" },
  { value: "event", label: "Event" },
  { value: "note", label: "Note" },
] as const;

function AllPage() {
  const { q, status, type, areaId, tagId } = Route.useSearch();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [searchInput, setSearchInput] = useState(q ?? "");
  // The search text this page last put in the address, to tell it from a Back or a nav link.
  const writtenQ = useRef(q);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { openEntryId, openEntry } = useOpenEntry();

  function updateSearch(patch: Readonly<AllEntriesSearch>) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  }

  function clearAllFilters() {
    const hadSearch = searchInput.trim().length > 0;
    writtenQ.current = undefined;
    setSearchInput("");
    updateSearch({
      q: undefined,
      status: undefined,
      type: undefined,
      areaId: undefined,
      tagId: undefined,
    });
    if (hadSearch && isDesktop) {
      searchInputRef.current?.focus();
    } else {
      focusFirstToolbarControl(toolbarRef.current);
    }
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
  useReportPageHeadingCount(
    !isLoading && error === null ? { count: entries.length, hasMore: hasNextPage } : null,
  );
  const secondaryFilterCount = [type, areaId, tagId].filter((value) => value !== undefined).length;
  const hasFilters =
    searchInput.trim().length > 0 || status !== undefined || secondaryFilterCount > 0;
  const isEmpty = !isLoading && error === null && entries.length === 0;
  const isFilteredEmpty = isEmpty && hasFilters;

  const secondaryFilters = (
    <div className="flex flex-wrap items-center gap-2 max-md:w-full">
      <Select
        items={TYPE_FILTER_ITEMS}
        value={type ?? ""}
        onValueChange={(value) => {
          updateSearch({
            type: value === "task" || value === "event" || value === "note" ? value : undefined,
          });
        }}
      >
        <SelectTrigger aria-label="Filter by type" className={FILTER_SELECT_CLASS}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TYPE_FILTER_ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <ViewFilters
        areaId={areaId ?? ""}
        tagId={tagId ?? ""}
        onAreaChange={(next) => updateSearch({ areaId: next || undefined })}
        onTagChange={(next) => updateSearch({ tagId: next || undefined })}
        showClear={false}
      />

      {hasFilters && !isFilteredEmpty ? <ClearFiltersButton onClick={clearAllFilters} /> : null}
    </div>
  );

  return (
    <div>
      <div className="space-y-2.5 border-b px-3 pb-2.5 md:px-6 md:py-3">
        <PageIntro>Search and browse every entry. Recently updated first.</PageIntro>

        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={searchInputRef}
            type="search"
            aria-label="Search entries"
            value={searchInput}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search title and body…"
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

        <ViewToolbar
          containerRef={toolbarRef}
          left={
            <SegmentedControl
              label="Status filter"
              options={STATUS_PRESETS}
              value={status ?? "all"}
              onChange={(next) => updateSearch({ status: next === "all" ? undefined : next })}
            />
          }
          filters={secondaryFilters}
          activeFilterCount={secondaryFilterCount}
        />
      </div>

      <ListLoadError
        isShown={error !== null && !query.isFetchNextPageError}
        message="Could not load entries."
        isFetching={query.isFetching}
        onRetry={() => void query.refetch()}
        className="mt-3"
      />

      {isLoading ? <ListSkeleton label="All entries" /> : null}

      {isEmpty ? (
        <ListEmpty
          heading={hasFilters ? "No entries match your filters." : "No entries yet."}
          hint={
            hasFilters
              ? "Clear the search or filters to see every entry."
              : "Add your first entry with New entry."
          }
          action={
            hasFilters ? (
              <ClearFiltersButton variant="outline" onClick={clearAllFilters} />
            ) : undefined
          }
        />
      ) : null}

      {!isLoading && entries.length > 0 ? (
        <>
          <EntryResults
            entries={entries}
            label="All entries"
            view="all"
            openEntryId={openEntryId}
            onOpenEntry={openEntry}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
          />
          <ListLoadError
            isShown={error !== null && query.isFetchNextPageError}
            message="Could not load entries."
            isFetching={query.isFetching}
            onRetry={() => void query.fetchNextPage()}
            className="mb-4"
          />
        </>
      ) : null}
    </div>
  );
}
