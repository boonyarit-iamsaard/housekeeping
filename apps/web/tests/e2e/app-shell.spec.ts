import { addCalendarDays } from "@housekeeping/domain/entry";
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

  const detail = page.getByRole("complementary", { name: "Entry details" });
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
