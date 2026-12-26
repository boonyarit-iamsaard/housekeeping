import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut, MoreHorizontal, Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/core/auth/client";
import { readSession, resetSessionCache } from "@/core/auth/session";
import { cn } from "@/core/ui/cn";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import type { NavBadgeCounts, ResolvedNavBadge } from "@/core/ui/navigation";
import { getMoreSheetBadge, getNavBadge, NAV_ITEMS, NAV_SECTIONS } from "@/core/ui/navigation";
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

function badgeToneClass(tone: ResolvedNavBadge["tone"]): string {
  return tone === "destructive"
    ? "bg-destructive text-destructive-foreground"
    : "bg-primary text-primary-foreground";
}

function AppLayout() {
  const { session, queryClient } = Route.useRouteContext();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { data: counts } = useEntryCountsQuery();
  const badgeCounts: NavBadgeCounts = {
    inbox: counts?.inbox ?? 0,
    stale: counts?.stale ?? 0,
  };
  const mobileBarItems = NAV_ITEMS.filter((item) => item.mobilePlacement === "bar");
  const mobileMoreItems = NAV_ITEMS.filter((item) => item.mobilePlacement === "more");
  const moreBadge = getMoreSheetBadge(badgeCounts);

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
          {NAV_SECTIONS.map((section) => {
            const items = NAV_ITEMS.filter((item) => item.section === section.id);
            return (
              <div key={section.id} className="space-y-1">
                {section.heading ? (
                  <p className="px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {section.heading}
                  </p>
                ) : null}

                {items.map((item) => {
                  const Icon = item.icon;
                  const badge = getNavBadge(item, badgeCounts);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      activeProps={{
                        className: "bg-secondary text-secondary-foreground font-medium",
                      }}
                      className={cn(
                        "flex items-center rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                        item.badge ? "justify-between" : "gap-2.5",
                      )}
                    >
                      {item.badge ? (
                        <span className="flex items-center gap-2.5">
                          <Icon className="size-4" />
                          <span>{item.label}</span>
                        </span>
                      ) : (
                        <>
                          <Icon className="size-4" />
                          <span>{item.label}</span>
                        </>
                      )}
                      {badge ? (
                        <span
                          aria-label={badge.ariaLabel}
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-medium",
                            badgeToneClass(badge.tone),
                          )}
                        >
                          {badge.count}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            );
          })}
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
        {mobileBarItems.map((item) => {
          const Icon = item.icon;
          const badge = getNavBadge(item, badgeCounts);
          return (
            <Link
              key={item.to}
              to={item.to}
              activeProps={{ className: "text-foreground font-medium" }}
              className={cn(
                "flex flex-col items-center gap-1 px-4 py-1 text-xs text-muted-foreground",
                item.badge && "relative",
              )}
            >
              {item.badge ? (
                <div className="relative">
                  <Icon className="size-5" />
                  {badge ? (
                    <span
                      aria-label={badge.ariaLabel}
                      className={cn(
                        "absolute -right-2.5 -top-1.5 min-w-4 rounded-full px-1 text-center text-[10px] font-medium leading-4",
                        badgeToneClass(badge.tone),
                      )}
                    >
                      {badge.count}
                    </span>
                  ) : null}
                </div>
              ) : (
                <Icon className="size-5" />
              )}
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          aria-label="More"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
          className="relative flex flex-col items-center gap-1 px-4 py-1 text-xs text-muted-foreground"
        >
          <div className="relative">
            <MoreHorizontal className="size-5" />
            {moreBadge ? (
              <span
                aria-label={moreBadge.ariaLabel}
                className={cn(
                  "absolute -right-2.5 -top-1.5 min-w-4 rounded-full px-1 text-center text-[10px] font-medium leading-4",
                  badgeToneClass(moreBadge.tone),
                )}
              >
                {moreBadge.count}
              </span>
            ) : null}
          </div>
          <span>More</span>
        </button>
      </nav>

      {/* Phone More menu sheet */}
      <ModalOverlay
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        ariaLabel="More views"
        backdropClassName="items-end justify-center md:hidden"
        panelClassName="w-full rounded-t-xl border-t border-border bg-card p-4 shadow-xl"
      >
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
          {mobileMoreItems.map((item) => {
            const Icon = item.icon;
            const badge = getNavBadge(item, badgeCounts);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex items-center rounded-md px-3 py-2.5 text-sm hover:bg-muted",
                  item.badge ? "justify-between" : "gap-3",
                )}
              >
                {item.badge ? (
                  <span className="flex items-center gap-3">
                    <Icon className="size-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </span>
                ) : (
                  <>
                    <Icon className="size-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </>
                )}
                {badge ? (
                  <span
                    aria-label={badge.ariaLabel}
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-medium",
                      badgeToneClass(badge.tone),
                    )}
                  >
                    {badge.count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </ModalOverlay>

      <GlobalCaptureDialog open={captureOpen} onClose={() => setCaptureOpen(false)} />
    </div>
  );
}
