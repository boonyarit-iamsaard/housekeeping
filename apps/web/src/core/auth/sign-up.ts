import type { QueryClient } from "@tanstack/react-query";
import { queryOptions } from "@tanstack/react-query";
import * as z from "zod";
import { getApiClient } from "@/core/api/client";
import { getSignUpStatus } from "@/core/api/generated/sdk.gen";

const signUpStatusSchema = z.enum(["open", "closed"]);

/** `unknown` when the API could not say. */
export type SignUpStatus = z.infer<typeof signUpStatusSchema> | "unknown";

const signUpResponseSchema = z.object({ signUp: signUpStatusSchema });

export function signUpQuery() {
  return queryOptions({
    queryKey: ["auth", "sign-up"] as const,
    queryFn: async ({ signal }) => {
      const { data } = await getSignUpStatus({ client: getApiClient(), signal });
      return signUpResponseSchema.parse(data).signUp;
    },
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

/** A failed read is not cached, so the next one asks again. */
export async function readSignUp(queryClient: QueryClient): Promise<SignUpStatus> {
  try {
    return await queryClient.query({ ...signUpQuery(), staleTime: "static" });
  } catch {
    return "unknown";
  }
}
