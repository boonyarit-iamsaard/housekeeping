import type { EntrySort, EntrySortColumn, EntryView, SortDirection } from "./queries";

export type EntryTableView = Exclude<EntryView, "today"> | "all";

export interface TableColumnDef {
  id: EntrySortColumn;
  label: string;
  className?: string;
}

const COLUMN_DEFS: Record<EntrySortColumn, TableColumnDef> = {
  title: { id: "title", label: "Title" },
  status: { id: "status", label: "Status", className: "w-19" },
  area: { id: "area", label: "Area", className: "@4xl:w-72" },
  date: { id: "date", label: "Date", className: "w-21" },
  deadline: { id: "deadline", label: "Deadline", className: "w-20" },
};

const VIEW_COLUMNS: Record<EntryTableView, readonly EntrySortColumn[]> = {
  inbox: ["title", "area", "deadline"],
  waiting: ["title", "area", "date", "deadline"],
  someday: ["title", "area", "date", "deadline"],
  stale: ["title", "area", "date", "deadline"],
  all: ["title", "status", "area", "date", "deadline"],
};

export function getTableColumns(view: EntryTableView): readonly TableColumnDef[] {
  return VIEW_COLUMNS[view].map((id) => COLUMN_DEFS[id]);
}

/**
 * Keeps wide-table row actions flush right inside the Area column, offset past
 * the columns that follow Area (Deadline on Inbox; Date and Deadline elsewhere).
 */
export function getRowActionsRightClass(view: EntryTableView): string {
  return view === "inbox"
    ? "@4xl:right-20 hover-only:@4xl:right-20"
    : "@4xl:right-41 hover-only:@4xl:right-41";
}

export interface SortOption {
  value: string;
  label: string;
}

const SORT_OPTION_LABELS: Record<EntrySortColumn, { asc: string; desc: string }> = {
  title: { asc: "Title (A–Z)", desc: "Title (Z–A)" },
  status: { asc: "Status (A–Z)", desc: "Status (Z–A)" },
  area: { asc: "Area (A–Z)", desc: "Area (Z–A)" },
  date: { asc: "Date (oldest)", desc: "Date (newest)" },
  deadline: { asc: "Deadline (soonest)", desc: "Deadline (latest)" },
};

export function getSortOptions(view: EntryTableView): readonly SortOption[] {
  const options: SortOption[] = [{ value: "", label: "Default order" }];
  for (const column of VIEW_COLUMNS[view]) {
    const labels = SORT_OPTION_LABELS[column];
    options.push(
      { value: `${column}:asc`, label: labels.asc },
      { value: `${column}:desc`, label: labels.desc },
    );
  }
  return options;
}

const SORT_COLUMNS: readonly EntrySortColumn[] = ["title", "status", "area", "date", "deadline"];
const SORT_DIRECTIONS: readonly SortDirection[] = ["asc", "desc"];

export function parseSortOptionValue(value: string): EntrySort | undefined {
  const [rawColumn, rawDirection] = value.split(":");
  const column = SORT_COLUMNS.find((item) => item === rawColumn);
  const direction = SORT_DIRECTIONS.find((item) => item === rawDirection);
  if (column === undefined || direction === undefined) {
    return undefined;
  }
  return { column, direction };
}

export function formatSortOptionValue(sort: EntrySort | undefined): string {
  return sort === undefined ? "" : `${sort.column}:${sort.direction}`;
}
