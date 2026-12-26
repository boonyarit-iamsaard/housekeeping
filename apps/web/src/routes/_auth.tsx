import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { readSession } from "@/core/auth/session";

export const Route = createFileRoute("/_auth")({
  beforeLoad: async ({ context }) => {
    const session = await readSession(context.queryClient);
    if (session) {
      throw redirect({ to: "/today" });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="w-full max-w-sm">
        <Outlet />
      </div>
    </main>
  );
}
