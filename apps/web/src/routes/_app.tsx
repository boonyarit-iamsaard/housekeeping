import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useLocation,
  useNavigate,
} from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { LogOut, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, X } from "lucide-react";
import type { Ref } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip";
import { authClient } from "@/core/auth/client";
import { readSession, resetSessionCache } from "@/core/auth/session";
import { cn } from "@/core/ui/cn";
import { useDocumentTitle } from "@/core/ui/document-title";
import { ModalOverlay } from "@/core/ui/modal-overlay";
import type { NavBadgeCounts, NavItemSpec, ResolvedNavBadge } from "@/core/ui/navigation";
import { getMoreSheetBadge, getNavBadge, NAV_ITEMS, NAV_SECTIONS } from "@/core/ui/navigation";
import type { PageHeadingCount } from "@/core/ui/page-heading-count";
import {
  formatHeadingCount,
  formatHeadingCountLabel,
  PageHeadingCountContext,
} from "@/core/ui/page-heading-count";
import { readSidebarCollapsed, writeSidebarCollapsed } from "@/core/ui/sidebar-state";
import { DESKTOP_QUERY, useMediaQuery, WIDE_DESKTOP_QUERY } from "@/core/ui/use-media-query";
import { resolveCaptureDefaults } from "@/features/entries/capture-defaults";
import { CaptureDialog } from "@/features/entries/capture-dialog";
import { formatFullDayHeading } from "@/features/entries/dates";
import { EntryDetailHost } from "@/features/entries/entry-detail-host";
import { useEntryCountsQuery } from "@/features/entries/queries";
import { ReviewQueueProvider } from "@/features/entries/review-queue-context";
import { UndoProvider } from "@/features/entries/undo-context";
import { useLocalToday } from "@/features/entries/use-local-today";
import { useOpenEntry } from "@/features/entries/use-open-entry";
import { validateViewFilterSearch } from "@/features/entries/view-search";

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

const NAV_ACTIVE_CLASS =
  "data-[status=active]:bg-secondary data-[status=active]:font-bold data-[status=active]:text-secondary-foreground";

/** The fill is a second copy below the lines, so it never covers an icon's inner details. */
function NavIcon({ icon: Icon, className }: Readonly<{ icon: LucideIcon; className: string }>) {
  return (
    <span className="relative">
      <Icon
        className={cn(
          "absolute inset-0 fill-icon-fill stroke-none group-data-[status=active]/nav:fill-icon-fill-active",
          className,
        )}
      />
      <Icon className={cn("relative", className)} />
    </span>
  );
}

function NavBadge({ badge, className }: Readonly<{ badge: ResolvedNavBadge; className?: string }>) {
  return (
    <span
      aria-label={badge.ariaLabel}
      className={cn(
        "min-w-5 rounded-full px-1.5 text-center text-xs font-bold leading-5",
        badge.tone === "destructive"
          ? "bg-folder-overdue text-foreground dark:bg-destructive dark:text-destructive-foreground"
          : "bg-primary text-primary-foreground dark:group-data-[status=active]/nav:bg-secondary-foreground dark:group-data-[status=active]/nav:text-secondary",
        className,
      )}
    >
      {badge.count}
    </span>
  );
}

function MobileTabIcon({
  icon,
  badge,
}: Readonly<{
  icon: LucideIcon;
  badge: ResolvedNavBadge | null;
}>) {
  return (
    <div className="relative">
      <NavIcon icon={icon} className="size-5.5" />
      {badge ? (
        <NavBadge
          badge={badge}
          className="absolute -right-2.5 -top-1.5 min-w-4 px-1 text-[10px] leading-4"
        />
      ) : null}
    </div>
  );
}

function RailHouseIcon() {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"
    >
      <svg viewBox="0 0 32 32" fill="none" className="size-6">
        <path
          d="M9 17.5L16 10.5L23 17.5M11.5 16.5V22.5H20.5V16.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function NavRowContent({
  item,
  badge,
  variant,
}: Readonly<{
  item: NavItemSpec;
  badge: ResolvedNavBadge | null;
  variant: "sidebar" | "rail" | "sheet";
}>) {
  if (variant === "rail") {
    return (
      <>
        <span className="relative flex items-center justify-center">
          <NavIcon icon={item.icon} className="size-4.5" />
          {badge ? (
            <NavBadge
              badge={badge}
              className="absolute -right-2 -top-1.5 min-w-4 px-1 text-[10px] leading-4"
            />
          ) : null}
        </span>
        <span className="sr-only">{item.label}</span>
      </>
    );
  }

  return (
    <>
      <span className={cn("flex items-center", variant === "sheet" ? "gap-3" : "gap-2.5")}>
        <NavIcon icon={item.icon} className={variant === "sheet" ? "size-5" : "size-4.5"} />
        <span>{item.label}</span>
      </span>
      {badge ? <NavBadge badge={badge} /> : null}
    </>
  );
}

function SidebarToggleButton({
  expanded,
  controlsId,
  buttonRef,
  onClick,
}: Readonly<{
  expanded: boolean;
  controlsId: string;
  buttonRef?: Ref<HTMLButtonElement>;
  onClick: () => void;
}>) {
  const label = expanded ? "Collapse sidebar" : "Expand sidebar";
  return (
    <Tooltip label={label} side="bottom">
      <Button
        ref={buttonRef}
        type="button"
        variant="ghost"
        size="sm"
        aria-label={label}
        aria-controls={controlsId}
        aria-expanded={expanded}
        className="size-8 shrink-0 p-0 text-muted-foreground"
        onClick={onClick}
      >
        {expanded ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
      </Button>
    </Tooltip>
  );
}

function SidebarNavAndFooter({
  variant,
  badgeCounts,
  email,
  signOutLabel,
  signingOut,
  onSignOut,
  onNavigate,
}: Readonly<{
  variant: "sidebar" | "rail";
  badgeCounts: NavBadgeCounts;
  email: string;
  signOutLabel: string;
  signingOut: boolean;
  onSignOut: () => void;
  onNavigate?: () => void;
}>) {
  const isRail = variant === "rail";

  return (
    <>
      <nav
        className={cn("flex-1 pb-4", isRail ? "space-y-1 px-2" : "space-y-5 px-2.5")}
        aria-label="Main navigation"
      >
        {NAV_SECTIONS.map((section) => {
          const items = NAV_ITEMS.filter((item) => item.section === section.id);
          return (
            <div key={section.id}>
              {section.heading && isRail ? (
                <hr className="mx-2 my-2 border-t border-border" />
              ) : null}
              {section.heading && !isRail ? (
                <p className="px-2.5 pb-1 text-xs text-muted-foreground">{section.heading}</p>
              ) : null}

              {items.map((item) => (
                <Tooltip key={item.to} label={item.label} side="right" disabled={!isRail}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    className={cn(
                      "group/nav flex h-9 items-center rounded-md text-sm font-semibold transition-colors hover:bg-muted",
                      isRail ? "justify-center px-0" : "justify-between px-2.5",
                      NAV_ACTIVE_CLASS,
                    )}
                  >
                    <NavRowContent
                      item={item}
                      badge={getNavBadge(item, badgeCounts)}
                      variant={variant}
                    />
                  </Link>
                </Tooltip>
              ))}
            </div>
          );
        })}
      </nav>
      <div className={cn("border-t", isRail ? "p-2" : "space-y-2 p-3")}>
        {isRail ? null : <p className="truncate px-1 text-xs text-muted-foreground">{email}</p>}
        <Tooltip label={signOutLabel} side="right" disabled={!isRail}>
          <Button
            variant="outline"
            size="sm"
            aria-label={isRail ? signOutLabel : undefined}
            className={cn("w-full", isRail ? "h-9 px-0" : "justify-start")}
            onClick={onSignOut}
            disabled={signingOut}
          >
            <LogOut className="size-4" />
            {isRail ? null : signOutLabel}
          </Button>
        </Tooltip>
      </div>
    </>
  );
}

/** The date below Today's heading on phones, and the end of that heading on wider screens. */
function TodayDate() {
  const today = useLocalToday();

  return (
    <p className="truncate text-sm text-muted-foreground md:text-xl md:font-extrabold md:leading-tight md:tracking-tight md:text-foreground">
      <span aria-hidden="true" className="max-md:hidden">
        ,&nbsp;
      </span>
      {formatFullDayHeading(today)}
    </p>
  );
}

function isSidebarShortcut(event: KeyboardEvent): boolean {
  return (
    !event.defaultPrevented &&
    !event.repeat &&
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "b"
  );
}

function hasBlockingDialogOpen(): boolean {
  return Array.from(document.querySelectorAll('dialog[open], [role="dialog"]')).some(
    (dialog) => dialog.getAttribute("aria-label") !== "Navigation",
  );
}

function useDesktopSidebar() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const [overlaySidebarOpen, setOverlaySidebarOpen] = useState(false);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const isWideDesktop = useMediaQuery(WIDE_DESKTOP_QUERY);
  const isNarrowDesktop = isDesktop && !isWideDesktop;
  const isOverlayOpen = isNarrowDesktop && overlaySidebarOpen;
  const isRail = !isWideDesktop || sidebarCollapsed;
  const sidebarExpanded = isWideDesktop ? !sidebarCollapsed : isOverlayOpen;
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const wasOverlayOpenRef = useRef(false);

  const toggleWideSidebar = useCallback(() => {
    setSidebarCollapsed((current) => {
      const next = !current;
      writeSidebarCollapsed(next);
      return next;
    });
  }, []);
  const toggleOverlaySidebar = useCallback(() => {
    setOverlaySidebarOpen((current) => !current);
  }, []);
  const closeOverlaySidebar = useCallback(() => {
    setOverlaySidebarOpen(false);
  }, []);
  const toggleSidebar = useCallback(() => {
    if (isWideDesktop) {
      toggleWideSidebar();
    } else {
      toggleOverlaySidebar();
    }
  }, [isWideDesktop, toggleOverlaySidebar, toggleWideSidebar]);

  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const wide = window.matchMedia(WIDE_DESKTOP_QUERY);
    const closeOverlay = () => {
      if (!desktop.matches || wide.matches) {
        setOverlaySidebarOpen(false);
      }
    };
    desktop.addEventListener("change", closeOverlay);
    wide.addEventListener("change", closeOverlay);
    return () => {
      desktop.removeEventListener("change", closeOverlay);
      wide.removeEventListener("change", closeOverlay);
    };
  }, []);

  useEffect(() => {
    const wasOpen = wasOverlayOpenRef.current;
    wasOverlayOpenRef.current = isOverlayOpen;
    if (wasOpen && !isOverlayOpen && isNarrowDesktop && !document.querySelector("dialog[open]")) {
      sidebarToggleRef.current?.focus();
    }
  }, [isOverlayOpen, isNarrowDesktop]);

  useEffect(() => {
    if (!isDesktop) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (!isSidebarShortcut(event) || !window.matchMedia(DESKTOP_QUERY).matches) {
        return;
      }
      if (hasBlockingDialogOpen()) {
        return;
      }
      event.preventDefault();
      if (window.matchMedia(WIDE_DESKTOP_QUERY).matches) {
        toggleWideSidebar();
      } else {
        toggleOverlaySidebar();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDesktop, toggleOverlaySidebar, toggleWideSidebar]);

  return {
    sidebarCollapsed,
    isDesktop,
    isNarrowDesktop,
    isOverlayOpen,
    isRail,
    sidebarExpanded,
    sidebarToggleRef,
    toggleSidebar,
    closeOverlaySidebar,
  };
}

function AppLayout() {
  const { session, queryClient } = Route.useRouteContext();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const locationSearch = useLocation({ select: (location) => location.search });
  const today = useLocalToday();
  const captureFilter = validateViewFilterSearch(
    typeof locationSearch === "object" && locationSearch !== null ? locationSearch : {},
  );
  const captureDefaults = resolveCaptureDefaults({
    pathname,
    search: captureFilter,
    today,
  });
  const [signingOut, setSigningOut] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [headingCount, setHeadingCount] = useState<PageHeadingCount | null>(null);
  const {
    sidebarCollapsed,
    isDesktop,
    isNarrowDesktop,
    isOverlayOpen,
    isRail,
    sidebarExpanded,
    sidebarToggleRef,
    toggleSidebar,
    closeOverlaySidebar,
  } = useDesktopSidebar();
  const signOutLabel = signingOut ? "Signing out…" : "Sign out";
  const { openEntryId, openEntry, closeEntry } = useOpenEntry();
  const { data: counts } = useEntryCountsQuery();
  const badgeCounts: NavBadgeCounts = {
    inbox: counts?.inbox ?? 0,
    stale: counts?.stale ?? 0,
  };
  const mobileBarItems = NAV_ITEMS.filter((item) => item.mobilePlacement === "bar");
  const mobileMoreItems = NAV_ITEMS.filter((item) => item.mobilePlacement === "more");
  const currentItem = NAV_ITEMS.find((item) => pathname.startsWith(item.to));
  const moreBadge = getMoreSheetBadge(badgeCounts);
  useDocumentTitle(currentItem?.label);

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
    <TooltipProvider>
      <div
        className={cn(
          "[--sidebar-width:3.5rem]",
          !sidebarCollapsed && "xl:[--sidebar-width:13rem]",
        )}
      >
        <UndoProvider>
          <ReviewQueueProvider>
            <PageHeadingCountContext value={setHeadingCount}>
              <div className="flex min-h-dvh">
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-primary-foreground focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                >
                  Skip to main content
                </a>

                {/* Desktop left sidebar */}
                <aside
                  id="app-sidebar"
                  className="sticky top-0 hidden h-dvh w-(--sidebar-width) shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r bg-card pb-safe-0 pt-safe-0 transition-[width] duration-200 ease-out md:flex"
                >
                  {isRail ? (
                    <div className="flex h-14 shrink-0 items-center justify-center">
                      <RailHouseIcon />
                      <span className="sr-only">Housekeeping</span>
                    </div>
                  ) : (
                    <p className="px-5 pb-3 pt-5 text-lg font-extrabold">Housekeeping</p>
                  )}

                  <SidebarNavAndFooter
                    variant={isRail ? "rail" : "sidebar"}
                    badgeCounts={badgeCounts}
                    email={session.user.email}
                    signOutLabel={signOutLabel}
                    signingOut={signingOut}
                    onSignOut={handleSignOut}
                  />
                </aside>

                {/* Main content area */}
                <div className="flex min-w-0 flex-1 flex-col">
                  <header className="z-20 flex items-center justify-between gap-4 bg-background px-4 pb-2 pt-safe-5 md:sticky md:top-0 md:h-[calc(3.5rem+env(safe-area-inset-top))] md:border-b md:px-6 md:pb-0 md:pt-safe-0">
                    <div className="flex min-w-0 items-center gap-2">
                      {isDesktop ? (
                        <SidebarToggleButton
                          expanded={sidebarExpanded}
                          controlsId={isNarrowDesktop ? "app-sidebar-overlay" : "app-sidebar"}
                          buttonRef={sidebarToggleRef}
                          onClick={toggleSidebar}
                        />
                      ) : null}
                      <div className="min-w-0 md:flex md:items-baseline">
                        <div className="flex min-w-0 items-baseline gap-2">
                          <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight md:text-xl">
                            {currentItem?.label}
                          </h1>
                          {headingCount !== null ? (
                            <span
                              aria-label={formatHeadingCountLabel(headingCount)}
                              className="shrink-0 text-sm font-bold tabular-nums text-muted-foreground"
                            >
                              {formatHeadingCount(headingCount)}
                            </span>
                          ) : null}
                        </div>
                        {currentItem?.to === "/today" ? <TodayDate /> : null}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="hidden shrink-0 md:inline-flex"
                      onClick={() => setCaptureOpen(true)}
                    >
                      <Plus className="size-4" />
                      New entry
                    </Button>
                  </header>

                  <main
                    id="main-content"
                    tabIndex={-1}
                    className="flex-1 pb-safe-36 outline-none md:pb-[calc(1.5rem+env(safe-area-inset-bottom)+var(--bulk-bar-offset,0px))]"
                  >
                    <Outlet />
                  </main>
                </div>

                <ModalOverlay
                  open={isOverlayOpen}
                  onClose={closeOverlaySidebar}
                  ariaLabel="Navigation"
                  backdropClassName="items-stretch justify-start"
                  panelClassName="flex h-full w-52 flex-col overflow-x-hidden overflow-y-auto border-r bg-card pb-safe-0 shadow-xl sidebar-enter"
                >
                  <div id="app-sidebar-overlay" className="flex h-full flex-col">
                    <div className="flex h-14 shrink-0 items-center justify-between pl-5 pr-3">
                      <p className="text-lg font-extrabold">Housekeeping</p>
                      <SidebarToggleButton
                        expanded={true}
                        controlsId="app-sidebar-overlay"
                        onClick={closeOverlaySidebar}
                      />
                    </div>
                    <SidebarNavAndFooter
                      variant="sidebar"
                      badgeCounts={badgeCounts}
                      email={session.user.email}
                      signOutLabel={signOutLabel}
                      signingOut={signingOut}
                      onSignOut={handleSignOut}
                      onNavigate={closeOverlaySidebar}
                    />
                  </div>
                </ModalOverlay>

                <EntryDetailHost
                  entryId={openEntryId}
                  onClose={closeEntry}
                  onAdvance={(nextId) => openEntry(nextId, { replace: true })}
                />

                {/* Phone floating + global capture button */}
                <button
                  type="button"
                  aria-label="New entry"
                  onClick={() => setCaptureOpen(true)}
                  className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] z-40 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95 md:hidden"
                >
                  <Plus className="size-6" />
                </button>

                {/* Phone bottom navigation bar */}
                <nav
                  aria-label="Mobile navigation"
                  className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-5 border-t bg-card px-safe pb-safe-0 md:hidden"
                >
                  {mobileBarItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        "group/nav m-1 flex min-w-0 flex-col items-center justify-center gap-1 rounded-md px-0.5 text-[11px] font-semibold",
                        NAV_ACTIVE_CLASS,
                      )}
                    >
                      <MobileTabIcon icon={item.icon} badge={getNavBadge(item, badgeCounts)} />
                      <span className="max-w-full truncate">{item.label}</span>
                    </Link>
                  ))}

                  <button
                    type="button"
                    aria-label={moreBadge ? `More, ${moreBadge.ariaLabel}` : "More"}
                    aria-expanded={moreOpen}
                    onClick={() => setMoreOpen(true)}
                    data-status={currentItem?.mobilePlacement === "more" ? "active" : undefined}
                    className={cn(
                      "group/nav m-1 flex flex-col items-center justify-center gap-1 rounded-md text-[11px] font-semibold",
                      NAV_ACTIVE_CLASS,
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
                  panelClassName="max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl surface-sheet px-4 pb-safe-8 pt-3 shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold">More views</h2>
                    <button
                      type="button"
                      aria-label="Close more views"
                      onClick={() => setMoreOpen(false)}
                      className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  <div className="space-y-1 pb-3 pt-1">
                    {mobileMoreItems.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          "group/nav flex h-13 items-center justify-between rounded-md px-3 text-base font-semibold",
                          NAV_ACTIVE_CLASS,
                        )}
                      >
                        <NavRowContent
                          item={item}
                          badge={getNavBadge(item, badgeCounts)}
                          variant="sheet"
                        />
                      </Link>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t pt-4">
                    <p className="truncate text-sm text-muted-foreground">{session.user.email}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSignOut}
                      disabled={signingOut}
                    >
                      <LogOut className="size-4" />
                      {signOutLabel}
                    </Button>
                  </div>
                </ModalOverlay>

                <CaptureDialog
                  open={captureOpen}
                  defaultDate={captureDefaults.defaultDate}
                  defaultStatus={captureDefaults.defaultStatus}
                  filter={captureDefaults.filter}
                  heading={captureDefaults.heading}
                  onClose={() => setCaptureOpen(false)}
                />
              </div>
            </PageHeadingCountContext>
          </ReviewQueueProvider>
        </UndoProvider>
      </div>
    </TooltipProvider>
  );
}
