import type { EntryType } from "@/core/api/generated/types.gen";
import type { AllStatusFilter, EntrySort, EntrySortColumn, SortDirection } from "./queries";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SORT_COLUMNS: readonly EntrySortColumn[] = ["title", "status", "area", "date", "deadline"];
const SORT_DIRECTIONS: readonly SortDirection[] = ["asc", "desc"];
const STATUS_FILTERS: readonly AllStatusFilter[] = ["active", "done", "dropped"];
const ENTRY_TYPES: readonly EntryType[] = ["task", "event", "note"];

/** The API's limit on a search text. */
export const MAX_SEARCH_LENGTH = 200;

export interface ViewFilterSearch {
  areaId?: string;
  tagId?: string;
}

export interface EntryListSearch extends ViewFilterSearch {
  sort?: EntrySortColumn;
  direction?: SortDirection;
}

export interface AllEntriesSearch extends ViewFilterSearch {
  q?: string;
  status?: AllStatusFilter;
  type?: EntryType;
}

function parseOption<T extends string>(options: readonly T[], value: unknown): T | undefined {
  return options.find((option) => option === value);
}

function parseUuid(value: unknown): string | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  return UUID_PATTERN.test(text) ? text : undefined;
}

function parseSearchText(value: unknown): string | undefined {
  // The router reads an unquoted ?q=2026 as a number.
  const text = typeof value === "number" ? String(value) : value;
  if (typeof text !== "string") {
    return undefined;
  }
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_SEARCH_LENGTH ? trimmed : undefined;
}

// Invalid values are returned as undefined, not left out, so that they replace the raw ones.
export function validateViewFilterSearch(search: Record<string, unknown>): ViewFilterSearch {
  return { areaId: parseUuid(search.areaId), tagId: parseUuid(search.tagId) };
}

export function validateEntryListSearch(search: Record<string, unknown>): EntryListSearch {
  const sort = parseOption(SORT_COLUMNS, search.sort);
  const direction = parseOption(SORT_DIRECTIONS, search.direction);
  const isSorted = sort !== undefined && direction !== undefined;
  return {
    sort: isSorted ? sort : undefined,
    direction: isSorted ? direction : undefined,
    ...validateViewFilterSearch(search),
  };
}

export function validateAllEntriesSearch(search: Record<string, unknown>): AllEntriesSearch {
  return {
    q: parseSearchText(search.q),
    status: parseOption(STATUS_FILTERS, search.status),
    type: parseOption(ENTRY_TYPES, search.type),
    ...validateViewFilterSearch(search),
  };
}

export function toEntrySort({ sort, direction }: Readonly<EntryListSearch>): EntrySort | undefined {
  return sort === undefined || direction === undefined ? undefined : { column: sort, direction };
}
