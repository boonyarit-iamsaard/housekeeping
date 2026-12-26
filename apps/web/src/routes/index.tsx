import { createFileRoute, redirect } from "@tanstack/react-router";
import { readSession } from "@/core/auth/session";

export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const session = await readSession(context.queryClient);
    throw redirect({ to: session ? "/today" : "/sign-in" });
  },
});
