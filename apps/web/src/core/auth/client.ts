import { createAuthClient } from "better-auth/react";
import { readClientConfig } from "@/core/env/config";

export const authClient = createAuthClient({
  baseURL: readClientConfig().apiOrigin,
  fetchOptions: {
    credentials: "include",
  },
});

export type Session = typeof authClient.$Infer.Session;
