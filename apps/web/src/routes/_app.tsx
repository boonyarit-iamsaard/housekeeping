import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  FolderKanban,
  Hourglass,
  Inbox,
  List,
  LogOut,
  MoreHorizontal,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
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
  const [moreOpen, setMoreOpen] = useState(false);
  const { data: counts } = useEntryCountsQuery();
  const inboxCount = counts?.inbox ?? 0;
  const staleCount = counts?.stale ?? 0;

  useEffect(() => {
    if (!moreOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [moreOpen]);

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

        <nav className="flex-1 space-y-5 px-2" aria-label="Main navigation">
          <div className="space-y-1">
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

            <Link
              to="/future-log"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <CalendarRange className="size-4" />
              <span>Future Log</span>
            </Link>
          </div>

          <div className="space-y-1">
            <p className="px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Review
            </p>

            <Link
              to="/waiting"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Hourglass className="size-4" />
              <span>Waiting</span>
            </Link>

            <Link
              to="/someday"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Sparkles className="size-4" />
              <span>Someday</span>
            </Link>

            <Link
              to="/stale"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <span className="flex items-center gap-2.5">
                <AlertTriangle className="size-4" />
                <span>Stale</span>
              </span>
              {staleCount > 0 ? (
                <span
                  aria-label={`${staleCount} Stale`}
                  className="rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground"
                >
                  {staleCount}
                </span>
              ) : null}
            </Link>
          </div>

          <div className="space-y-1">
            <p className="px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Archive
            </p>

            <Link
              to="/all"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <List className="size-4" />
              <span>All</span>
            </Link>

            <Link
              to="/areas"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <FolderKanban className="size-4" />
              <span>Areas</span>
            </Link>
          </div>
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

        <Link
          to="/future-log"
          activeProps={{ className: "text-foreground font-medium" }}
          className="flex flex-col items-center gap-1 px-4 py-1 text-xs text-muted-foreground"
        >
          <CalendarRange className="size-5" />
          <span>Future Log</span>
        </Link>

        <button
          type="button"
          aria-label="More"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
          className="relative flex flex-col items-center gap-1 px-4 py-1 text-xs text-muted-foreground"
        >
          <div className="relative">
            <MoreHorizontal className="size-5" />
            {staleCount > 0 ? (
              <span
                aria-label={`${staleCount} Stale`}
                className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-medium leading-4 text-destructive-foreground"
              >
                {staleCount}
              </span>
            ) : null}
          </div>
          <span>More</span>
        </button>
      </nav>

      {/* Phone More menu sheet */}
      {moreOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="More views"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setMoreOpen(false);
            }
          }}
        >
          <div className="w-full rounded-t-xl border-t border-border bg-card p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">More views</h2>
              <button
                type="button"
                aria-label="Close more views"
                onClick={() => setMoreOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-1">
              <Link
                to="/waiting"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-muted"
              >
                <Hourglass className="size-4 text-muted-foreground" />
                <span>Waiting</span>
              </Link>

              <Link
                to="/someday"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-muted"
              >
                <Sparkles className="size-4 text-muted-foreground" />
                <span>Someday</span>
              </Link>

              <Link
                to="/stale"
                onClick={() => setMoreOpen(false)}
                className="flex items-center justify-between rounded-md px-3 py-2.5 text-sm hover:bg-muted"
              >
                <span className="flex items-center gap-3">
                  <AlertTriangle className="size-4 text-muted-foreground" />
                  <span>Stale</span>
                </span>
                {staleCount > 0 ? (
                  <span
                    aria-label={`${staleCount} Stale`}
                    className="rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground"
                  >
                    {staleCount}
                  </span>
                ) : null}
              </Link>

              <Link
                to="/all"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-muted"
              >
                <List className="size-4 text-muted-foreground" />
                <span>All</span>
              </Link>

              <Link
                to="/areas"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-muted"
              >
                <FolderKanban className="size-4 text-muted-foreground" />
                <span>Areas</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <GlobalCaptureDialog open={captureOpen} onClose={() => setCaptureOpen(false)} />
    </div>
  );
}
