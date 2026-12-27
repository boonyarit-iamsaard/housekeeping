import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useLocation,
  useNavigate,
} from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { LogOut, MoreHorizontal, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/core/auth/client";
import { readSession, resetSessionCache } from "@/core/auth/session";
import { cn } from "@/core/ui/cn";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import type { NavBadgeCounts, NavItemSpec, ResolvedNavBadge } from "@/core/ui/navigation";
import { getMoreSheetBadge, getNavBadge, NAV_ITEMS, NAV_SECTIONS } from "@/core/ui/navigation";
import { DESKTOP_QUERY } from "@/core/ui/use-media-query";
import { CaptureDialog } from "@/features/entries/capture-dialog";
import { EntryDetailHost } from "@/features/entries/entry-detail-host";
import { useEntryCountsQuery } from "@/features/entries/queries";
import { UndoProvider } from "@/features/entries/undo-context";
import { useOpenEntry } from "@/features/entries/use-open-entry";

export interface AppSearch {
  entry?: string;
}

function validateAppSearch(search: Record<string, unknown>): AppSearch {
  if (typeof search.entry === "string") {
    const trimmed = search.entry.trim();
    if (trimmed.length > 0) {
      return { entry: trimmed };
    }
  }
  return {};
}

export const Route = createFileRoute("/_app")({
  validateSearch: validateAppSearch,
  beforeLoad: async ({ context }) => {
    const session = await readSession(context.queryClient);
    if (!session) {
      throw redirect({ to: "/sign-in" });
    }
    return { session };
  },
  component: AppLayout,
});

function filledBadgeClass(tone: ResolvedNavBadge["tone"]): string {
  return tone === "destructive"
    ? "bg-destructive text-destructive-foreground"
    : "bg-primary text-primary-foreground";
}

function MobileTabIcon({
  icon: Icon,
  badge,
}: Readonly<{
  icon: LucideIcon;
  badge: ResolvedNavBadge | null;
}>) {
  return (
    <div className="relative">
      <Icon className="size-[22px]" />
      {badge ? (
        <span
          aria-label={badge.ariaLabel}
          className={cn(
            "absolute -right-2.5 -top-1.5 min-w-4 rounded-full px-1 text-center text-[10px] font-semibold leading-4",
            filledBadgeClass(badge.tone),
          )}
        >
          {badge.count}
        </span>
      ) : null}
    </div>
  );
}

function NavRowContent({
  item,
  badge,
  variant,
}: Readonly<{
  item: NavItemSpec;
  badge: ResolvedNavBadge | null;
  variant: "sidebar" | "sheet";
}>) {
  const Icon = item.icon;
  return (
    <>
      <span className={cn("flex items-center", variant === "sheet" ? "gap-3" : "gap-2.5")}>
        <Icon className={variant === "sheet" ? "size-5 text-muted-foreground" : "size-4"} />
        <span>{item.label}</span>
      </span>
      {badge ? (
        <span
          aria-label={badge.ariaLabel}
          className={cn(
            "text-xs",
            badge.tone === "destructive" ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {badge.count}
        </span>
      ) : null}
    </>
  );
}

function AppLayout() {
  const { session, queryClient } = Route.useRouteContext();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const [signingOut, setSigningOut] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { openEntryId, closeEntry } = useOpenEntry();
  const { data: counts } = useEntryCountsQuery();
  const badgeCounts: NavBadgeCounts = {
    inbox: counts?.inbox ?? 0,
    stale: counts?.stale ?? 0,
  };
  const mobileBarItems = NAV_ITEMS.filter((item) => item.mobilePlacement === "bar");
  const mobileMoreItems = NAV_ITEMS.filter((item) => item.mobilePlacement === "more");
  const currentItem = NAV_ITEMS.find((item) => pathname.startsWith(item.to));
  const moreBadge = getMoreSheetBadge(badgeCounts);

  useEffect(() => {
    // The sheet is phone-only, and an open modal dialog would leave the desktop layout inert.
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const closeMore = () => setMoreOpen(false);
    desktop.addEventListener("change", closeMore);
    return () => desktop.removeEventListener("change", closeMore);
  }, []);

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
    <UndoProvider>
      <div className="flex min-h-dvh">
        {/* Desktop left sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col overflow-y-auto border-r bg-card pb-safe-0 pt-safe-0 md:flex">
          <p className="px-5 pb-3 pt-5 text-sm font-semibold">Housekeeping</p>

          <nav className="flex-1 space-y-5 px-2.5 pb-4" aria-label="Main navigation">
            {NAV_SECTIONS.map((section) => {
              const items = NAV_ITEMS.filter((item) => item.section === section.id);
              return (
                <div key={section.id}>
                  {section.heading ? (
                    <p className="px-2.5 pb-1 text-xs text-muted-foreground">{section.heading}</p>
                  ) : null}

                  {items.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      activeProps={{
                        className:
                          "bg-secondary text-secondary-foreground font-medium hover:bg-secondary",
                      }}
                      className="flex h-8 items-center justify-between rounded-md px-2.5 text-sm transition-colors hover:bg-muted"
                    >
                      <NavRowContent
                        item={item}
                        badge={getNavBadge(item, badgeCounts)}
                        variant="sidebar"
                      />
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>

          <div className="space-y-2 border-t p-3">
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
          <header className="z-20 flex items-center justify-between bg-background px-4 pb-2 pt-safe-5 md:sticky md:top-0 md:h-[calc(3.5rem+env(safe-area-inset-top))] md:border-b md:px-6 md:pb-0 md:pt-safe-0">
            <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight md:text-base md:font-semibold">
              {currentItem?.label}
            </h1>
            <Button
              type="button"
              size="sm"
              className="hidden md:inline-flex"
              onClick={() => setCaptureOpen(true)}
            >
              <Plus className="size-4" />
              New entry
            </Button>
          </header>

          <main className="flex-1 pb-safe-36 md:pb-safe-6">
            <Outlet />
          </main>
        </div>

        <EntryDetailHost entryId={openEntryId} onClose={closeEntry} />

        {/* Phone floating + global capture button */}
        <button
          type="button"
          aria-label="Capture entry"
          onClick={() => setCaptureOpen(true)}
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] z-40 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95 md:hidden"
        >
          <Plus className="size-6" />
        </button>

        {/* Phone bottom navigation bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-5 border-t bg-background px-safe pb-safe-0 md:hidden"
        >
          {mobileBarItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeProps={{ className: "text-primary font-semibold" }}
              className="flex min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[11px] text-muted-foreground"
            >
              <MobileTabIcon icon={item.icon} badge={getNavBadge(item, badgeCounts)} />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          ))}

          <button
            type="button"
            aria-label="More"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px]",
              currentItem?.mobilePlacement === "more"
                ? "font-semibold text-primary"
                : "text-muted-foreground",
            )}
          >
            <MobileTabIcon icon={MoreHorizontal} badge={moreBadge} />
            <span>More</span>
          </button>
        </nav>

        {/* Phone More menu sheet */}
        <ModalOverlay
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          ariaLabel="More views"
          backdropClassName="items-end justify-center"
          panelClassName="max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl bg-background px-4 pb-safe-8 pt-3 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">More views</h2>
            <button
              type="button"
              aria-label="Close more views"
              onClick={() => setMoreOpen(false)}
              className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="divide-y">
            {mobileMoreItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMoreOpen(false)}
                className="flex h-13 items-center justify-between text-base"
              >
                <NavRowContent item={item} badge={getNavBadge(item, badgeCounts)} variant="sheet" />
              </Link>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 border-t pt-4">
            <p className="truncate text-sm text-muted-foreground">{session.user.email}</p>
            <Button variant="outline" size="sm" onClick={handleSignOut} disabled={signingOut}>
              <LogOut className="size-4" />
              {signingOut ? "Signing out..." : "Sign out"}
            </Button>
          </div>
        </ModalOverlay>

        <CaptureDialog open={captureOpen} onClose={() => setCaptureOpen(false)} />
      </div>
    </UndoProvider>
  );
}
