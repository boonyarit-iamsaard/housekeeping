import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { CalendarDays, Inbox, LogOut, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/core/auth/client";
import { readSession, resetSessionCache } from "@/core/auth/session";
import { GlobalCaptureDialog } from "@/features/entries/global-capture-dialog";
import { useEntryCountsQuery } from "@/features/entries/queries";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context }) => {
    const session = await readSession(context.queryClient);
    if (!session) {
      throw redirect({ to: "/sign-in" });
    }
    return { session };
  },
  component: AppLayout,
});

function AppLayout() {
  const { session, queryClient } = Route.useRouteContext();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const { data: counts } = useEntryCountsQuery();
  const inboxCount = counts?.inbox ?? 0;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      resetSessionCache(queryClient);
      await navigate({ to: "/sign-in", replace: true });
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop left sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="flex h-14 items-center border-b border-border px-4">
          <span className="text-sm font-semibold tracking-tight">Housekeeping</span>
        </div>

        <div className="p-3">
          <Button
            type="button"
            className="w-full justify-start"
            size="sm"
            onClick={() => setCaptureOpen(true)}
          >
            <Plus className="size-4" />
            New entry
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-2" aria-label="Main navigation">
          <Link
            to="/today"
            activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <CalendarDays className="size-4" />
            <span>Today</span>
          </Link>

          <Link
            to="/inbox"
            activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
            className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <span className="flex items-center gap-2.5">
              <Inbox className="size-4" />
              <span>Inbox</span>
            </span>
            {inboxCount > 0 ? (
              <span
                aria-label={`${inboxCount} in Inbox`}
                className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground"
              >
                {inboxCount}
              </span>
            ) : null}
          </Link>
        </nav>

        <div className="space-y-2 border-t border-border p-3">
          <p className="truncate px-1 text-xs text-muted-foreground">{session.user.email}</p>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <LogOut className="size-4" />
            {signingOut ? "Signing out..." : "Sign out"}
          </Button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden">
          <span className="text-sm font-semibold tracking-tight">Housekeeping</span>
          <Button variant="ghost" size="sm" onClick={handleSignOut} disabled={signingOut}>
            <LogOut className="size-4" />
            {signingOut ? "Signing out..." : "Sign out"}
          </Button>
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-24 md:p-6 md:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Phone floating + global capture button */}
      <button
        type="button"
        aria-label="Capture entry"
        onClick={() => setCaptureOpen(true)}
        className="fixed bottom-20 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 md:hidden"
      >
        <Plus className="size-6" />
      </button>

      {/* Phone bottom navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-card md:hidden"
      >
        <Link
          to="/today"
          activeProps={{ className: "text-foreground font-medium" }}
          className="flex flex-col items-center gap-1 px-4 py-1 text-xs text-muted-foreground"
        >
          <CalendarDays className="size-5" />
          <span>Today</span>
        </Link>

        <Link
          to="/inbox"
          activeProps={{ className: "text-foreground font-medium" }}
          className="relative flex flex-col items-center gap-1 px-4 py-1 text-xs text-muted-foreground"
        >
          <div className="relative">
            <Inbox className="size-5" />
            {inboxCount > 0 ? (
              <span
                aria-label={`${inboxCount} in Inbox`}
                className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-medium leading-4 text-primary-foreground"
              >
                {inboxCount}
              </span>
            ) : null}
          </div>
          <span>Inbox</span>
        </Link>
      </nav>

      <GlobalCaptureDialog open={captureOpen} onClose={() => setCaptureOpen(false)} />
    </div>
  );
}
