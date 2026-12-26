import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiClient } from "@/core/api/client";
import {
  createEntry,
  deleteEntry,
  getEntryCounts,
  listAreas,
  listEntries,
  updateEntry,
} from "@/core/api/generated/sdk.gen";
import type {
  Area,
  CreateEntryRequest,
  Entry,
  EntryCountsResponse,
  UpdateEntryRequest,
} from "@/core/api/generated/types.gen";
import { ApiProblemError, parseApiProblem } from "@/core/api/problem";
import { getLocalToday } from "./dates";

export type EntryView = "today" | "inbox" | "waiting" | "someday" | "stale";

export interface FutureLogQueryOptions {
  today?: string;
  includeClosed?: boolean;
}

export const entryKeys = {
  all: ["entries"] as const,
  view: (view: EntryView, today: string) => ["entries", "view", view, today] as const,
  futureLog: ({ today, includeClosed }: Readonly<{ today: string; includeClosed: boolean }>) =>
    ["entries", "view", "future-log", today, includeClosed] as const,
  counts: (today: string) => ["entries", "counts", today] as const,
  areas: ["areas"] as const,
};

interface GeneratedResult<T> {
  data?: T;
  error?: unknown;
  response?: Response;
}

function throwApiProblem(result: Readonly<GeneratedResult<unknown>>): never {
  const fallbackResponse = result.response ?? new Response(null, { status: 500 });
  throw new ApiProblemError(parseApiProblem(result.error, fallbackResponse));
}

function unwrap<T>(result: Readonly<GeneratedResult<T>>): T {
  if (result.response?.ok && result.data !== undefined) {
    return result.data;
  }
  throwApiProblem(result);
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useEntriesQuery(view: EntryView, today = getLocalToday()) {
  return useQuery<Entry[]>({
    queryKey: entryKeys.view(view, today),
    queryFn: async () => {
      const response = await listEntries({
        client: getApiClient(),
        query: view === "today" || view === "stale" ? { view, today } : { view },
      });
      return unwrap(response).items;
    },
  });
}

export function useFutureLogEntriesQuery({
  today = getLocalToday(),
  includeClosed = false,
}: Readonly<FutureLogQueryOptions> = {}) {
  return useQuery<Entry[]>({
    queryKey: entryKeys.futureLog({ today, includeClosed }),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const response = await listEntries({
        client: getApiClient(),
        query: {
          view: "future-log",
          today,
          limit: 500,
          ...(includeClosed ? { includeClosed: "true" as const } : {}),
        },
      });
      return unwrap(response).items;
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
      return unwrap(response);
    },
  });
}

export function useAreasQuery() {
  return useQuery<Area[]>({
    queryKey: entryKeys.areas,
    queryFn: async () => {
      const response = await listAreas({ client: getApiClient() });
      return unwrap(response).items;
    },
    staleTime: 5 * 60_000,
  });
}

export function useCreateEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation<Entry, ApiProblemError, { body: CreateEntryRequest; idempotencyKey?: string }>(
    {
      mutationFn: async ({ body, idempotencyKey }) => {
        const response = await createEntry({
          client: getApiClient(),
          headers: { "Idempotency-Key": idempotencyKey ?? generateIdempotencyKey() },
          body,
        });
        return unwrap(response);
      },
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: entryKeys.all });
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
      return unwrap(response);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: entryKeys.all });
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
      if (!response.response?.ok) {
        throwApiProblem(response);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: entryKeys.all });
    },
  });
}
