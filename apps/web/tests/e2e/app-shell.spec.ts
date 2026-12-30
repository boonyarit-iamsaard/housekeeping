import { addCalendarDays } from "@housekeeping/domain/entry";
import type { Locator } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { localToday, openView, seedEntries, signUpToToday } from "./helpers.ts";

const VIEWS = [
  "Today",
  "Inbox",
  "Calendar",
  "Future Log",
  "Waiting",
  "Someday",
  "Stale",
  "All",
  "Areas",
] as const;

const CAPTURE_HEADING: Record<(typeof VIEWS)[number], string> = {
  Today: "Add to Today",
  Inbox: "Add to Inbox",
  Calendar: "Add to Inbox",
  "Future Log": "Add to Inbox",
  Waiting: "Add to Waiting",
  Someday: "Add to Someday",
  Stale: "Add to Inbox",
  All: "Add to Inbox",
  Areas: "Add to Inbox",
};

test("layout switches at 768px and quick capture opens from every view", async ({ page }) => {
  await signUpToToday(page, { prefix: "shell" });
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(mobileNav).toBeHidden();
  for (const view of VIEWS) {
    await openView(mainNav, view);
    await expect(page).toHaveTitle(`${view} · Housekeeping`);
    await expect(page.getByRole("heading", { level: 1, name: view })).toBeVisible();
    await page.getByRole("button", { name: "New entry" }).click();
    const capture = page.getByRole("dialog", { name: CAPTURE_HEADING[view] });
    await expect(capture.getByLabel("Entry title")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(capture).toBeHidden();
  }

  await page.setViewportSize({ width: 767, height: 900 });
  await expect(mainNav).toBeHidden();
  for (const view of VIEWS) {
    if ((await mobileNav.getByRole("link", { name: view }).count()) > 0) {
      await openView(mobileNav, view);
    } else {
      await mobileNav.getByRole("button", { name: /^More/ }).click();
      await openView(page.getByRole("dialog", { name: "More views" }), view);
    }
    await expect(page).toHaveTitle(`${view} · Housekeeping`);
    await expect(page.getByRole("heading", { level: 1, name: view })).toBeVisible();
    await page.getByRole("button", { name: "New entry" }).click();
    const capture = page.getByRole("dialog", { name: CAPTURE_HEADING[view] });
    await expect(capture.getByLabel("Entry title")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(capture).toBeHidden();
  }
});

test("phone sheets hold keyboard focus, return it on close, and offer sign out", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "shell" });

  const more = page.getByRole("button", { name: "More" });
  const sheet = page.getByRole("dialog", { name: "More views" });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(sheet.getByRole("button", { name: "Close more views" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(more).toBeFocused();

  await page.keyboard.press("Enter");
  await sheet.getByRole("button", { name: "Sign out" }).press("Enter");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("tag suggestions and the date menu work by keyboard", async ({ page }) => {
  await signUpToToday(page, { prefix: "shell" });
  const title = page.getByLabel("Entry title");
  for (const name of ["First entry", "Second entry"]) {
    await title.fill(name);
    await title.press("Enter");
    await expect(page.getByText(name)).toBeVisible();
  }

  const detail = page.getByRole("dialog", { name: "Entry details" });
  await page.getByText("First entry").click();
  await detail.getByLabel("Add tag").fill("errands");
  await detail.getByLabel("Add tag").press("Enter");
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();
  await expect(page.getByRole("listitem").filter({ hasText: "#errands" })).toBeVisible();

  await page.getByText("Second entry").click();
  await detail.getByLabel("Add tag").focus();
  await page.keyboard.press("Tab");
  const suggestion = detail.getByRole("option", { name: "#errands" });
  await expect(suggestion).toBeFocused();

  // Escape closes only the suggestions, so the edit survives.
  await page.keyboard.press("Escape");
  await expect(suggestion).toBeHidden();
  await expect(detail).toBeVisible();

  await detail.getByLabel("Add tag").fill("err");
  await page.keyboard.press("Tab");
  await expect(suggestion).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(detail.getByRole("button", { name: "Remove tag errands" })).toBeVisible();
  await expect(detail.getByLabel("Add tag")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(detail).toBeHidden();
  // The row takes the focus one frame later, and must not take it from the date menu.
  await expect(page.getByText("Second entry")).toBeFocused();

  const redate = page.getByRole("button", { name: "Re-date Second entry" });
  await redate.press("Enter");
  await page.keyboard.press("Tab");
  const dateOptions = page.getByRole("group", { name: "Date options" });
  await expect(dateOptions.getByRole("menu")).toHaveCount(0);
  await expect(dateOptions.getByRole("button", { name: "Today", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(redate).toBeFocused();
});

test("rows stay readable at 768px and reachable behind the phone capture button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 500 });
  await signUpToToday(page, { prefix: "shell" });
  const title = page.getByLabel("Entry title");
  const names = Array.from({ length: 8 }, (_, index) => `Plan quarterly review ${index + 1}`);
  for (const name of names) {
    await title.fill(name);
    await title.press("Enter");
    await expect(page.getByText(name)).toBeVisible();
  }

  await page.goto("/future-log");
  const rowTitle = page.getByText("Plan quarterly review 1", { exact: true });
  await expect(rowTitle).toBeVisible();
  expect(await rowTitle.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);

  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto("/today");
  await page.getByRole("button", { name: `Mark ${names[0]} done` }).focus();
  for (const name of names) {
    // Each phone row has three stops: its bullet, its title, and its more actions button.
    for (const buttonName of [`Mark ${name} done`, name, `More actions for ${name}`]) {
      const rowButton = page.getByRole("button", { name: buttonName, exact: true });
      await expect(rowButton).toBeFocused();
      const covered = await rowButton.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return !node.contains(top);
      });
      expect(covered, `${buttonName} is covered`).toBe(false);
      await page.keyboard.press("Tab");
    }
  }
});

test("the More sheet closes when the window grows to the desktop layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "shell" });
  await page.getByRole("button", { name: "More" }).click();
  const sheet = page.getByRole("dialog", { name: "More views" });
  await expect(sheet).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(sheet).toBeHidden();
});

test("a long area name does not make phone views scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "shell" });
  const areaName = "Community Volunteering & Neighborhood Projects";
  await page.goto("/areas");
  await page.getByLabel("New area name").fill(areaName);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText(areaName, { exact: true })).toBeVisible();

  for (const route of ["/today", "/calendar", "/future-log", "/all"]) {
    await page.goto(route);
    await page.getByRole("button", { name: /^Filters/ }).click();
    await page.getByLabel("Filter by area").click();
    await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(4);
    await page.keyboard.press("Escape");
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, `${route} overflows`).toBe(390);
  }
});

test("New entry captures into Waiting and All's empty state names New entry", async ({ page }) => {
  await signUpToToday(page, { prefix: "capture-defaults" });
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });

  await openView(mainNav, "All");
  await expect(page.getByText("Add your first entry with New entry.")).toBeVisible();

  await openView(mainNav, "Waiting");
  await page.getByRole("button", { name: "New entry" }).click();
  const waitingDialog = page.getByRole("dialog", { name: "Add to Waiting" });
  await expect(waitingDialog.getByText("Adds to", { exact: true })).toBeVisible();
  await expect(waitingDialog.getByRole("button", { name: "Don't add to Waiting" })).toBeVisible();
  await waitingDialog.getByLabel("Entry title").fill("Reply from plumber");
  await waitingDialog.getByLabel("Entry title").press("Enter");
  await expect(waitingDialog).toBeHidden();
  await expect(page.getByRole("table", { name: "Waiting entries" })).toContainText(
    "Reply from plumber",
  );
});

test("skip link, signed-out titles, heading counts, and More badge accessible name", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await expect(page).toHaveTitle("Sign in · Housekeeping");
  await page.goto("/sign-up");
  await expect(page).toHaveTitle("Create account · Housekeeping");

  await signUpToToday(page, { prefix: "a11y" });
  await seedEntries(page, [
    { title: "Old task", date: addCalendarDays(localToday(), -10) },
    { title: "Loose thought" },
  ]);

  await page.goto("/inbox");
  await expect(page.getByRole("heading", { level: 1, name: "Inbox" })).toBeVisible();
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await skipLink.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();

  const header = page.locator("header");
  await expect(header.getByLabel("1 entry")).toHaveText("1");
  await page.goto("/all");
  await expect(header.getByLabel("2 entries")).toHaveText("2");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", {
      name: "More, 1 Stale",
    }),
  ).toBeVisible();
});

async function widthOf(locator: Locator) {
  const box = await locator.boundingBox();
  return box === null ? -1 : Math.round(box.width);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error("Expected element to have a bounding box");
  }
  return box;
}

async function centerXOf(locator: Locator) {
  const box = await boxOf(locator);
  return box.x + box.width / 2;
}

test("sidebar toggles between 208px and 56px from 1280px, persists, and falls back when storage is blocked", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "sidebar-toggle" });

  const sidebar = page.locator("aside");
  const main = page.locator("main");
  const collapseButton = page.getByRole("button", { name: "Collapse sidebar" });
  const expandButton = page.getByRole("button", { name: "Expand sidebar" });

  await expect(collapseButton).toBeVisible();
  await expect(collapseButton).toHaveAttribute("aria-expanded", "true");
  const expandedSidebarWidth = await widthOf(sidebar);
  const expandedMainWidth = await widthOf(main);
  expect(expandedSidebarWidth).toBe(208);

  await collapseButton.click();
  await expect(expandButton).toBeVisible();
  await expect(expandButton).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => widthOf(sidebar)).toBe(56);
  const collapsedMainWidth = await widthOf(main);
  expect(collapsedMainWidth).toBe(expandedMainWidth + 152);

  await page.reload();
  await expect(expandButton).toBeVisible();
  await expect.poll(() => widthOf(sidebar)).toBe(56);

  // Below 1280px the sidebar rests on the 56px rail with an Expand button, without losing the saved choice.
  await page.setViewportSize({ width: 1279, height: 900 });
  await expect(expandButton).toBeVisible();
  await expect(expandButton).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => widthOf(sidebar)).toBe(56);

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(expandButton).toBeVisible();
  await expect.poll(() => widthOf(sidebar)).toBe(56);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(expandButton).toBeVisible();
  await expect.poll(() => widthOf(sidebar)).toBe(56);

  // When localStorage is blocked, toggling still works for the life of the page.
  const blockedPage = await context.newPage();
  await blockedPage.addInitScript(() => {
    const blocked = {
      getItem() {
        throw new DOMException("Blocked", "SecurityError");
      },
      setItem() {
        throw new DOMException("Blocked", "SecurityError");
      },
      removeItem() {
        throw new DOMException("Blocked", "SecurityError");
      },
      clear() {
        throw new DOMException("Blocked", "SecurityError");
      },
      key() {
        return null;
      },
      length: 0,
    };
    Object.defineProperty(window, "localStorage", { value: blocked, configurable: true });
  });
  await blockedPage.setViewportSize({ width: 1280, height: 900 });
  await blockedPage.goto("/today");
  const blockedSidebar = blockedPage.locator("aside");
  await expect.poll(() => widthOf(blockedSidebar)).toBe(208);
  await blockedPage.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect.poll(() => widthOf(blockedSidebar)).toBe(56);
  await blockedPage.getByRole("button", { name: "Expand sidebar" }).click();
  await expect.poll(() => widthOf(blockedSidebar)).toBe(208);
  await blockedPage.close();
});

test("Ctrl/Meta+B toggles the sidebar from 1280px unless a dialog or drawer is open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "sidebar-shortcut" });
  await seedEntries(page, [{ title: "Shortcut test entry", date: localToday() }]);
  await page.reload();

  const sidebar = page.locator("aside");
  await expect.poll(() => widthOf(sidebar)).toBe(208);

  await page.keyboard.press("Control+b");
  await expect.poll(() => widthOf(sidebar)).toBe(56);

  await page.keyboard.press("Meta+b");
  await expect.poll(() => widthOf(sidebar)).toBe(208);

  // Opening New entry dialog blocks the shortcut.
  await page.getByRole("button", { name: "New entry" }).click();
  const capture = page.getByRole("dialog", { name: "Add to Today" });
  await expect(capture).toBeVisible();
  await page.keyboard.press("Control+b");
  await expect.poll(() => widthOf(sidebar)).toBe(208);
  await page.keyboard.press("Escape");
  await expect(capture).toBeHidden();

  // Opening Entry details drawer blocks the shortcut.
  await page.getByText("Shortcut test entry", { exact: true }).click();
  const detail = page.getByRole("dialog", { name: "Entry details" });
  await expect(detail).toBeVisible();
  await page.keyboard.press("Control+b");
  await expect.poll(() => widthOf(sidebar)).toBe(208);
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  // Between 768px and 1279px, Ctrl/Meta+B toggles the overlay sidebar without changing the saved wide choice.
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect.poll(() => widthOf(sidebar)).toBe(56);
  const overlay = page.getByRole("dialog", { name: "Navigation" });
  await page.keyboard.press("Control+b");
  await expect(overlay).toBeVisible();
  await page.keyboard.press("Meta+b");
  await expect(overlay).toBeHidden();

  // Opening a dialog at 1024px also blocks the shortcut.
  await page.getByRole("button", { name: "New entry" }).click();
  await expect(capture).toBeVisible();
  await page.keyboard.press("Control+b");
  await expect(overlay).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(capture).toBeHidden();

  // Opening Entry details at 1024px also blocks the shortcut.
  await page.getByText("Shortcut test entry", { exact: true }).click();
  await expect(detail).toBeVisible();
  await page.keyboard.press("Control+b");
  await expect(overlay).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  // Returning to 1280px restores the saved expanded width.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(() => widthOf(sidebar)).toBe(208);

  // On phones the shortcut does nothing.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sidebar).toBeHidden();
  await page.keyboard.press("Control+b");
  await expect(overlay).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(() => widthOf(sidebar)).toBe(208);
});

test("collapsed rail shows house icon, dividers, corner badges, tooltips, and sign out icon", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "sidebar-rail" });
  await seedEntries(page, [
    { title: "Inbox thought" },
    { title: "Very old task", date: addCalendarDays(localToday(), -10) },
  ]);
  await page.reload();

  const sidebar = page.locator("aside");
  const mainNav = sidebar.getByRole("navigation", { name: "Main navigation" });

  // Email is visible when expanded.
  await expect(sidebar.getByText(/@example\.com$/)).toBeVisible();
  await expect(sidebar.getByText("Housekeeping", { exact: true })).toBeVisible();
  await expect(mainNav.getByText("Review", { exact: true })).toBeVisible();
  await expect(mainNav.getByText("Archive", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect.poll(() => widthOf(sidebar)).toBe(56);

  // Wordmark, section headings, and email are visually replaced/hidden in rail mode.
  await expect(sidebar.locator("p", { hasText: "Housekeeping" })).toHaveCount(0);
  await expect(sidebar.locator("svg").first()).toBeVisible();
  await expect(sidebar.getByText(/@example\.com$/)).toBeHidden();
  await expect(mainNav.getByText("Review", { exact: true })).toBeHidden();
  await expect(mainNav.getByText("Archive", { exact: true })).toBeHidden();
  await expect(mainNav.getByRole("separator")).toHaveCount(2);

  // Accessible names and count badges stay available.
  const inboxLink = mainNav.getByRole("link", { name: /Inbox/ });
  const staleLink = mainNav.getByRole("link", { name: /Stale/ });
  await expect(inboxLink.getByLabel("1 in Inbox")).toHaveText("1");
  await expect(staleLink.getByLabel("1 Stale")).toHaveText("1");

  // Hover tooltip on nav icon.
  await inboxLink.hover();
  await expect(page.getByRole("tooltip", { name: "Inbox" })).toBeVisible();

  // Keyboard focus tooltip on nav icon and navigation via Enter.
  await page.mouse.move(0, 0);
  await page.getByRole("link", { name: "Skip to main content" }).focus();
  await page.keyboard.press("Tab");
  const todayLink = mainNav.getByRole("link", { name: "Today" });
  await expect(todayLink).toBeFocused();
  await expect(page.getByRole("tooltip", { name: "Today" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(inboxLink).toBeFocused();
  await expect(page.getByRole("tooltip", { name: "Inbox" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/inbox$/);

  // Sign out icon keeps its accessible name, shows tooltip on hover and keyboard focus, and signs out.
  const signOutButton = sidebar.getByRole("button", { name: "Sign out" });
  await signOutButton.hover();
  await expect(page.getByRole("tooltip", { name: "Sign out" })).toBeVisible();
  await page.mouse.move(0, 0);
  await mainNav.getByRole("link", { name: "Areas" }).focus();
  await page.keyboard.press("Tab");
  await expect(signOutButton).toBeFocused();
  await expect(page.getByRole("tooltip", { name: "Sign out" })).toBeVisible();
  await signOutButton.press("Enter");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("bulk actions bar and undo message stay centered over the list and reduced motion skips transitions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "sidebar-center" });
  await seedEntries(page, [
    { title: "Center check one", date: localToday() },
    { title: "Center check two", date: localToday() },
  ]);
  await page.reload();

  const sidebar = page.locator("aside");
  const main = page.locator("main");
  const bulkBar = page.getByRole("group", { name: "Bulk actions" });

  // Select an entry while expanded (208px) and check bulk bar centering over <main>.
  await page.getByRole("checkbox", { name: "Select Center check one" }).check();
  await expect(bulkBar).toBeVisible();
  await expect
    .poll(async () => Math.abs((await centerXOf(bulkBar)) - (await centerXOf(main))))
    .toBeLessThanOrEqual(2);

  // Collapse to 56px and confirm bulk bar recenters over <main>.
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect.poll(() => widthOf(sidebar)).toBe(56);
  await expect
    .poll(async () => Math.abs((await centerXOf(bulkBar)) - (await centerXOf(main))))
    .toBeLessThanOrEqual(2);

  // Trigger Undo while collapsed and confirm undo message is centered over <main>.
  await page.getByRole("button", { name: "Clear selection" }).click();
  await page.getByRole("button", { name: "Mark Center check two done" }).click();
  const undoStatus = page.getByRole("status").filter({ hasText: "Undo" });
  await expect(undoStatus).toBeVisible();
  await expect
    .poll(async () => Math.abs((await centerXOf(undoStatus)) - (await centerXOf(main))))
    .toBeLessThanOrEqual(2);

  // Expand back to 208px and confirm undo message recenters over <main>.
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect.poll(() => widthOf(sidebar)).toBe(208);
  await expect
    .poll(async () => Math.abs((await centerXOf(undoStatus)) - (await centerXOf(main))))
    .toBeLessThanOrEqual(2);

  // With reduced motion on, the sidebar does not animate.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const duration = await sidebar.evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(duration).toBe("0s");
});

test("narrow desktop sidebar starts on the rail, opens as an overlay without moving the page, and closes in every way", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await signUpToToday(page, { prefix: "sidebar-overlay" });

  const sidebar = page.locator("aside");
  const main = page.locator("main");
  const expandButton = page.locator("header").getByRole("button", { name: "Expand sidebar" });
  const overlay = page.getByRole("dialog", { name: "Navigation" });
  const overlayCollapse = overlay.getByRole("button", { name: "Collapse sidebar" });

  await expect.poll(() => widthOf(sidebar)).toBe(56);
  const initialMainBox = await boxOf(main);

  // Open via header toggle button: overlay is 208px over the page, <main> does not move or resize,
  // focus moves into the overlay, and the page behind is inert.
  await expandButton.click();
  await expect(overlay).toBeVisible();
  const overlayPanel = overlay.locator("> div");
  await expect.poll(() => widthOf(overlayPanel)).toBe(208);
  const openMainBox = await boxOf(main);
  expect(Math.round(openMainBox.x)).toBe(Math.round(initialMainBox.x));
  expect(Math.round(openMainBox.width)).toBe(Math.round(initialMainBox.width));
  await expect.poll(() => overlay.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await expect(overlayCollapse).toBeFocused();

  // Clicking a control in the inert background is blocked by the modal dialog scrim.
  const mainIsInert = await main.evaluate((el) => {
    const dialog = document.querySelector('dialog[open][aria-label="Navigation"]');
    return dialog !== null && !dialog.contains(el);
  });
  expect(mainIsInert).toBe(true);

  // Close with the toggle button inside the overlay -> focus returns to header Expand button.
  await overlayCollapse.click();
  await expect(overlay).toBeHidden();
  await expect(expandButton).toBeFocused();

  // Close with Escape -> focus returns to header Expand button.
  await expandButton.click();
  await expect(overlay).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(overlay).toBeHidden();
  await expect(expandButton).toBeFocused();

  // Close by clicking outside on the scrim -> focus returns to header Expand button.
  await expandButton.click();
  await expect(overlay).toBeVisible();
  await page.mouse.click(500, 400);
  await expect(overlay).toBeHidden();
  await expect(expandButton).toBeFocused();

  // Close with Ctrl+B -> focus returns to header Expand button.
  await page.keyboard.press("Control+b");
  await expect(overlay).toBeVisible();
  await page.keyboard.press("Control+b");
  await expect(overlay).toBeHidden();
  await expect(expandButton).toBeFocused();

  // Close by choosing a view -> focus returns to header Expand button.
  await expandButton.click();
  await expect(overlay).toBeVisible();
  await openView(overlay.getByRole("navigation", { name: "Main navigation" }), "Inbox");
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(overlay).toBeHidden();
  await expect(expandButton).toBeFocused();

  // Reduced motion disables the overlay entrance animation.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expandButton.click();
  await expect(overlay).toBeVisible();
  const animationName = await overlay
    .locator("> div")
    .evaluate((el) => getComputedStyle(el).animationName);
  expect(animationName).toBe("none");
  await page.keyboard.press("Escape");
  await expect(overlay).toBeHidden();
});

test("narrow desktop overlay never overwrites saved wide choice and resizing handles 1280px and phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "sidebar-resize" });

  const sidebar = page.locator("aside");
  const overlay = page.getByRole("dialog", { name: "Navigation" });
  const headerExpand = page.locator("header").getByRole("button", { name: "Expand sidebar" });
  const headerCollapse = page.locator("header").getByRole("button", { name: "Collapse sidebar" });

  // Wide desktop starts expanded (208px). Resize to 768px, open overlay, resize back to 1280px:
  // overlay closes and wide desktop restores expanded (208px).
  await expect.poll(() => widthOf(sidebar)).toBe(208);
  await page.setViewportSize({ width: 768, height: 900 });
  await expect.poll(() => widthOf(sidebar)).toBe(56);
  await headerExpand.click();
  await expect(overlay).toBeVisible();
  const storedWhileExpanded = await page.evaluate(() =>
    window.localStorage.getItem("housekeeping:sidebar-collapsed"),
  );
  expect(storedWhileExpanded).toBeNull();

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(overlay).toBeHidden();
  await expect.poll(() => widthOf(sidebar)).toBe(208);

  // Now collapse on wide desktop (56px). Resize to 1279px, open overlay, resize back to 1280px:
  // overlay closes and wide desktop restores collapsed (56px).
  await headerCollapse.click();
  await expect.poll(() => widthOf(sidebar)).toBe(56);
  await page.setViewportSize({ width: 1279, height: 900 });
  await expect.poll(() => widthOf(sidebar)).toBe(56);
  await headerExpand.click();
  await expect(overlay).toBeVisible();
  const storedWhileCollapsed = await page.evaluate(() =>
    window.localStorage.getItem("housekeeping:sidebar-collapsed"),
  );
  expect(storedWhileCollapsed).toBe("true");

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(overlay).toBeHidden();
  await expect.poll(() => widthOf(sidebar)).toBe(56);

  // Resizing to a phone width while the overlay is open closes it and leaves the page usable.
  await page.setViewportSize({ width: 768, height: 900 });
  await headerExpand.click();
  await expect(overlay).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(overlay).toBeHidden();
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("dialog", { name: "More views" })).toBeVisible();
});

test("bulk actions bar and undo message stay centered over the list at 768px", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await signUpToToday(page, { prefix: "sidebar-center-768" });
  await seedEntries(page, [
    { title: "Tablet center one", date: localToday() },
    { title: "Tablet center two", date: localToday() },
  ]);
  await page.reload();

  const main = page.locator("main");
  const bulkBar = page.getByRole("group", { name: "Bulk actions" });

  await page.getByRole("checkbox", { name: "Select Tablet center one" }).check();
  await expect(bulkBar).toBeVisible();
  await expect
    .poll(async () => Math.abs((await centerXOf(bulkBar)) - (await centerXOf(main))))
    .toBeLessThanOrEqual(2);

  await page.getByRole("button", { name: "Clear selection" }).click();
  await page.getByRole("button", { name: "Mark Tablet center two done" }).click();
  const undoStatus = page.getByRole("status").filter({ hasText: "Undo" });
  await expect(undoStatus).toBeVisible();
  await expect
    .poll(async () => Math.abs((await centerXOf(undoStatus)) - (await centerXOf(main))))
    .toBeLessThanOrEqual(2);
});
