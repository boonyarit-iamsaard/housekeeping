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
    <main className="flex min-h-dvh flex-col items-center justify-center px-3 pb-safe-6 pt-safe-6">
      <div className="w-full max-w-100">
        <p className="mb-6 text-center text-2xl font-extrabold">Housekeeping</p>
        <Outlet />
      </div>
    </main>
  );
}
