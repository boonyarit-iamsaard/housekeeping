import type { QueryClient } from "@tanstack/react-query";
import { queryOptions } from "@tanstack/react-query";
import * as z from "zod";
import { getApiClient } from "@/core/api/client";
import { getSignUpStatus } from "@/core/api/generated/sdk.gen";

const signUpStatusSchema = z.enum(["open", "closed"]);

export type SignUpStatus = z.infer<typeof signUpStatusSchema>;

const signUpResponseSchema = z.object({ signUp: signUpStatusSchema });

export function signUpQuery() {
  return queryOptions({
    queryKey: ["auth", "sign-up"] as const,
    queryFn: async ({ signal }): Promise<SignUpStatus> => {
      try {
        const result = await getSignUpStatus({ client: getApiClient(), signal });
        if (!result.response?.ok || result.data === undefined) {
          return "closed";
        }
        const parsed = signUpResponseSchema.safeParse(result.data);
        return parsed.success ? parsed.data.signUp : "closed";
      } catch {
        return "closed";
      }
    },
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

export function readSignUp(queryClient: QueryClient): Promise<SignUpStatus> {
  return queryClient.fetchQuery({ ...signUpQuery(), staleTime: "static" });
}
