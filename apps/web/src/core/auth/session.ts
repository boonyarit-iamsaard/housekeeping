import type { QueryClient } from "@tanstack/react-query";
import { queryOptions } from "@tanstack/react-query";
import type { Session } from "@/core/auth/client";
import { authClient } from "@/core/auth/client";

/**
 * The session as the API last reported it. Route guards read it from the
 * query cache and only fetch when the cache is empty.
 */
export function sessionQuery() {
  return queryOptions({
    queryKey: ["auth", "session"] as const,
    queryFn: async (): Promise<Session | null> => {
      const { data, error } = await authClient.getSession();
      if (error) {
        throw new Error(error.message ?? error.statusText);
      }
      return data;
    },
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

export function readSession(queryClient: QueryClient): Promise<Session | null> {
  return queryClient.fetchQuery({ ...sessionQuery(), staleTime: "static" });
}

/**
 * Every cached read belongs to one signed-in user, so a session change
 * (sign in, sign up, sign out, or 401) drops them all.
 */
export function resetSessionCache(queryClient: QueryClient): void {
  queryClient.clear();
}
