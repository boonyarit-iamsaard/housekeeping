import type { InfiniteData } from "@tanstack/react-query";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getApiClient } from "@/core/api/client";
import {
  batchUpdateEntries,
  createArea,
  createEntry,
  deleteArea,
  deleteEntry,
  getEntry,
  getEntryCounts,
  listAreas,
  listEntries,
  listTags,
  updateArea,
  updateEntry,
} from "@/core/api/generated/sdk.gen";
import type {
  Area,
  BatchUpdateEntriesRequest,
  BatchUpdateEntriesResponse,
  CreateAreaRequest,
  CreateEntryRequest,
  DeleteAreaResponse,
  Entry,
  EntryCountsResponse,
  EntryListResponse,
  EntryType,
  ListEntriesData,
  Tag,
  UpdateAreaRequest,
  UpdateEntryRequest,
} from "@/core/api/generated/types.gen";
import { ApiProblemError, createIdempotencyKey, unwrapApiResponse } from "@/core/api/http";
import { getLocalDayBounds, getLocalToday } from "./dates";

export type EntryView = "today" | "inbox" | "waiting" | "someday" | "stale";

export type AllStatusFilter = "active" | "done" | "dropped";

export interface EntryFilterOptions {
  areaId?: string;
  tagId?: string;
}

export type EntrySortColumn = NonNullable<NonNullable<ListEntriesData["query"]>["sort"]>;
export type SortDirection = NonNullable<NonNullable<ListEntriesData["query"]>["direction"]>;

export interface EntrySort {
  column: EntrySortColumn;
  direction: SortDirection;
}

export interface ViewQueryOptions extends EntryFilterOptions {
  today?: string;
  /** Replaces the view's default order. */
  sort?: EntrySort;
}

export interface FutureLogQueryOptions extends EntryFilterOptions {
  today?: string;
  includeClosed?: boolean;
}

export interface CalendarQueryOptions extends EntryFilterOptions {
  start: string;
  end: string;
  today?: string;
}

export interface DoneTodayQueryOptions extends EntryFilterOptions {
  today: string;
}

export interface AllEntriesQueryOptions extends EntryFilterOptions {
  q?: string;
  status?: AllStatusFilter;
  type?: EntryType;
  today?: string;
  limit?: number;
}

export const entryKeys = {
  all: ["entries"] as const,
  view: (view: EntryView, options: Readonly<ViewQueryOptions> = {}) =>
    [
      "entries",
      "view",
      view,
      options.today ?? null,
      options.areaId ?? null,
      options.tagId ?? null,
      options.sort?.column ?? null,
      options.sort?.direction ?? null,
    ] as const,
  futureLog: ({
    today,
    includeClosed,
    areaId,
    tagId,
  }: Readonly<{ today: string; includeClosed: boolean; areaId?: string; tagId?: string }>) =>
    ["entries", "view", "future-log", today, includeClosed, areaId ?? null, tagId ?? null] as const,
  calendar: ({
    start,
    end,
    today,
    areaId,
    tagId,
  }: Readonly<{ start: string; end: string; today: string; areaId?: string; tagId?: string }>) =>
    ["entries", "view", "calendar", start, end, today, areaId ?? null, tagId ?? null] as const,
  allView: (filters: Readonly<AllEntriesQueryOptions>) =>
    [
      "entries",
      "view",
      "all",
      filters.q ?? "",
      filters.status ?? null,
      filters.type ?? null,
      filters.areaId ?? null,
      filters.tagId ?? null,
      filters.today ?? null,
      filters.limit ?? 50,
    ] as const,
  doneInDay: ({
    start,
    end,
    areaId,
    tagId,
  }: Readonly<{ start: string; end: string; areaId?: string; tagId?: string }>) =>
    ["entries", "view", "done-in-day", start, end, areaId ?? null, tagId ?? null] as const,
  counts: (today: string) => ["entries", "counts", today] as const,
  detail: (id: string, today: string) => ["entries", "detail", id, today] as const,
  areas: ["areas"] as const,
  tags: ["tags"] as const,
};

function getNextCursor(lastPage: Readonly<EntryListResponse>) {
  return lastPage.nextCursor ?? undefined;
}

function flattenPages(data: Readonly<InfiniteData<EntryListResponse>>): Entry[] {
  return data.pages.flatMap((page) => page.items);
}

export function useEntriesQuery(view: EntryView, options: Readonly<ViewQueryOptions> = {}) {
  const today = options.today ?? getLocalToday();
  return useInfiniteQuery<
    EntryListResponse,
    ApiProblemError,
    Entry[],
    ReturnType<typeof entryKeys.view>,
    string | undefined
  >({
    queryKey: entryKeys.view(view, { ...options, today }),
    initialPageParam: undefined,
    getNextPageParam: getNextCursor,
    select: flattenPages,
    // Keeps the column header that was just used, and its focus, on screen.
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam }) => {
      const response = await listEntries({
        client: getApiClient(),
        query: {
          view,
          ...(view === "today" || view === "stale" ? { today } : {}),
          ...(options.sort ? { sort: options.sort.column, direction: options.sort.direction } : {}),
          ...(options.areaId ? { areaId: options.areaId } : {}),
          ...(options.tagId ? { tagId: options.tagId } : {}),
          ...(pageParam === undefined ? {} : { cursor: pageParam }),
        },
      });
      return unwrapApiResponse(response);
    },
  });
}

/** Entries marked Done during the local day `today`, latest first. */
export function useDoneTodayQuery({ today, areaId, tagId }: Readonly<DoneTodayQueryOptions>) {
  const { start, end } = getLocalDayBounds(today);
  return useInfiniteQuery<
    EntryListResponse,
    ApiProblemError,
    Entry[],
    ReturnType<typeof entryKeys.doneInDay>,
    string | undefined
  >({
    queryKey: entryKeys.doneInDay({ start, end, areaId, tagId }),
    // Every change waits for the lists to refresh, so a failure here must not hold up the rest.
    retry: false,
    initialPageParam: undefined,
    getNextPageParam: getNextCursor,
    select: flattenPages,
    // A new filter keeps the old rows until its own arrive, but a new day starts empty.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[3] === start ? previousData : undefined,
    queryFn: async ({ pageParam }) => {
      const response = await listEntries({
        client: getApiClient(),
        query: {
          view: "all",
          today,
          status: "done",
          closedFrom: start,
          closedBefore: end,
          ...(areaId ? { areaId } : {}),
          ...(tagId ? { tagId } : {}),
          ...(pageParam === undefined ? {} : { cursor: pageParam }),
        },
      });
      return unwrapApiResponse(response);
    },
  });
}

export function useFutureLogEntriesQuery({
  today = getLocalToday(),
  includeClosed = false,
  areaId,
  tagId,
}: Readonly<FutureLogQueryOptions> = {}) {
  return useInfiniteQuery<
    EntryListResponse,
    ApiProblemError,
    Entry[],
    ReturnType<typeof entryKeys.futureLog>,
    string | undefined
  >({
    queryKey: entryKeys.futureLog({ today, includeClosed, areaId, tagId }),
    initialPageParam: undefined,
    getNextPageParam: getNextCursor,
    select: flattenPages,
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam }) => {
      const response = await listEntries({
        client: getApiClient(),
        query: {
          view: "future-log",
          today,
          limit: 500,
          ...(includeClosed ? { includeClosed: "true" as const } : {}),
          ...(areaId ? { areaId } : {}),
          ...(tagId ? { tagId } : {}),
          ...(pageParam === undefined ? {} : { cursor: pageParam }),
        },
      });
      return unwrapApiResponse(response);
    },
  });
}

export function useAllEntriesInfiniteQuery({
  q,
  status,
  type,
  areaId,
  tagId,
  today = getLocalToday(),
  limit = 50,
}: Readonly<AllEntriesQueryOptions> = {}) {
  return useInfiniteQuery<
    EntryListResponse,
    ApiProblemError,
    InfiniteData<EntryListResponse>,
    ReturnType<typeof entryKeys.allView>,
    string | undefined
  >({
    queryKey: entryKeys.allView({ q, status, type, areaId, tagId, today, limit }),
    initialPageParam: undefined,
    getNextPageParam: getNextCursor,
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam }) => {
      const trimmedQ = q?.trim() ?? "";
      const response = await listEntries({
        client: getApiClient(),
        query: {
          view: "all",
          today,
          limit,
          ...(trimmedQ.length > 0 ? { q: trimmedQ } : {}),
          ...(status ? { status } : {}),
          ...(type ? { type } : {}),
          ...(areaId ? { areaId } : {}),
          ...(tagId ? { tagId } : {}),
          ...(pageParam === undefined ? {} : { cursor: pageParam }),
        },
      });
      return unwrapApiResponse(response);
    },
  });
}

export function useEntryCountsQuery(today = getLocalToday()) {
  return useQuery<EntryCountsResponse>({
    queryKey: entryKeys.counts(today),
    queryFn: async () => {
      const response = await getEntryCounts({
        client: getApiClient(),
        query: { today },
      });
      return unwrapApiResponse(response);
    },
  });
}

export function isEntryNotFoundProblem(error: unknown): boolean {
  return (
    error instanceof ApiProblemError &&
    (error.problem.status === 400 || error.problem.status === 404)
  );
}

export function useEntryQuery(entryId: string | undefined, today = getLocalToday()) {
  return useQuery<Entry, ApiProblemError>({
    queryKey: entryKeys.detail(entryId ?? "", today),
    enabled: entryId !== undefined,
    retry: (failureCount, error) => !isEntryNotFoundProblem(error) && failureCount < 2,
    queryFn: async () => {
      if (entryId === undefined) {
        throw new Error("Entry id is required");
      }
      const response = await getEntry({
        client: getApiClient(),
        path: { id: entryId },
        query: { today },
      });
      return unwrapApiResponse(response);
    },
  });
}

export function useAreasQuery() {
  return useQuery<Area[]>({
    queryKey: entryKeys.areas,
    queryFn: async () => {
      const response = await listAreas({ client: getApiClient() });
      return unwrapApiResponse(response).items;
    },
    staleTime: 5 * 60_000,
  });
}

export function useTagsQuery() {
  return useQuery<Tag[]>({
    queryKey: entryKeys.tags,
    queryFn: async () => {
      const response = await listTags({ client: getApiClient() });
      return unwrapApiResponse(response).items;
    },
    staleTime: 5 * 60_000,
  });
}

export function useCreateAreaMutation() {
  const queryClient = useQueryClient();
  return useMutation<Area, ApiProblemError, CreateAreaRequest>({
    mutationFn: async (body) => {
      const response = await createArea({
        client: getApiClient(),
        body,
      });
      return unwrapApiResponse(response);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: entryKeys.areas });
    },
  });
}

export function useUpdateAreaMutation() {
  const queryClient = useQueryClient();
  return useMutation<Area, ApiProblemError, { id: string; body: UpdateAreaRequest }>({
    mutationFn: async ({ id, body }) => {
      const response = await updateArea({
        client: getApiClient(),
        path: { id },
        body,
      });
      return unwrapApiResponse(response);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: entryKeys.areas }),
        queryClient.invalidateQueries({ queryKey: entryKeys.all }),
      ]);
    },
  });
}

export function useDeleteAreaMutation() {
  const queryClient = useQueryClient();
  return useMutation<DeleteAreaResponse, ApiProblemError, string>({
    mutationFn: async (id) => {
      const response = await deleteArea({
        client: getApiClient(),
        path: { id },
      });
      return unwrapApiResponse(response);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: entryKeys.areas }),
        queryClient.invalidateQueries({ queryKey: entryKeys.all }),
      ]);
    },
  });
}

export function useCreateEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation<Entry, ApiProblemError, { body: CreateEntryRequest; idempotencyKey?: string }>(
    {
      mutationFn: async ({ body, idempotencyKey }) => {
        const response = await createEntry({
          client: getApiClient(),
          headers: { "Idempotency-Key": idempotencyKey ?? createIdempotencyKey() },
          body,
        });
        return unwrapApiResponse(response);
      },
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: entryKeys.all }),
          queryClient.invalidateQueries({ queryKey: entryKeys.tags }),
        ]);
      },
    },
  );
}

export function useUpdateEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation<Entry, ApiProblemError, { id: string; body: UpdateEntryRequest }>({
    mutationFn: async ({ id, body }) => {
      const response = await updateEntry({
        client: getApiClient(),
        path: { id },
        body,
      });
      return unwrapApiResponse(response);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: entryKeys.all }),
        queryClient.invalidateQueries({ queryKey: entryKeys.tags }),
      ]);
    },
  });
}

export function useDeleteEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiProblemError, string>({
    mutationFn: async (id) => {
      const response = await deleteEntry({
        client: getApiClient(),
        path: { id },
      });
      return unwrapApiResponse(response);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: entryKeys.all });
    },
  });
}

export function useBatchUpdateEntriesMutation() {
  const queryClient = useQueryClient();
  return useMutation<BatchUpdateEntriesResponse, ApiProblemError, BatchUpdateEntriesRequest>({
    mutationFn: async (body) => {
      const response = await batchUpdateEntries({
        client: getApiClient(),
        body,
      });
      return unwrapApiResponse(response);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: entryKeys.all });
    },
  });
}

async function fetchAllCalendarPages({
  start,
  end,
  today,
  areaId,
  tagId,
  signal,
  cursor,
  seenCursors = new Set<string>(),
}: Readonly<
  CalendarQueryOptions & {
    today: string;
    signal: AbortSignal;
    cursor?: string;
    seenCursors?: Set<string>;
  }
>): Promise<Entry[]> {
  const response = await listEntries({
    client: getApiClient(),
    signal,
    query: {
      view: "calendar",
      start,
      end,
      today,
      limit: 500,
      ...(areaId ? { areaId } : {}),
      ...(tagId ? { tagId } : {}),
      ...(cursor === undefined ? {} : { cursor }),
    },
  });
  const page = unwrapApiResponse(response);
  if (page.nextCursor === null) {
    return page.items;
  }
  if (seenCursors.has(page.nextCursor)) {
    throw new Error("Calendar paging repeated a cursor.");
  }
  seenCursors.add(page.nextCursor);
  const rest = await fetchAllCalendarPages({
    start,
    end,
    today,
    areaId,
    tagId,
    signal,
    cursor: page.nextCursor,
    seenCursors,
  });
  return [...page.items, ...rest];
}

export function useCalendarEntriesQuery({
  start,
  end,
  today = getLocalToday(),
  areaId,
  tagId,
}: Readonly<CalendarQueryOptions>) {
  return useQuery<Entry[], ApiProblemError>({
    queryKey: entryKeys.calendar({ start, end, today, areaId, tagId }),
    retry: false,
    queryFn: ({ signal }) => fetchAllCalendarPages({ start, end, today, areaId, tagId, signal }),
  });
}
