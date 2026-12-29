import { expect, test } from "@playwright/test";
import { seedEntries, signUpToToday } from "./helpers.ts";

const NOW = new Date(2026, 3, 29, 10);
const TODAY = "2026-04-29";

test("phone rows have a 44px more button on every list view except Calendar", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "phone-rows", name: "Phone Rows Owner" });
  await seedEntries(page, [
    { title: "Today task", date: TODAY },
    { title: "Inbox task" },
    { title: "Waiting task", status: "waiting" },
    { title: "Someday task", status: "someday" },
    { title: "Stale task", date: "2026-04-01" },
    { title: "Future task", date: "2026-05" },
  ]);

  const routes = [
    { path: "/today", title: "Today task" },
    { path: "/inbox", title: "Inbox task" },
    { path: "/waiting", title: "Waiting task" },
    { path: "/someday", title: "Someday task" },
    { path: "/stale", title: "Stale task" },
    { path: "/all", title: "Inbox task" },
    { path: "/future-log", title: "Future task" },
  ];

  for (const { path, title } of routes) {
    await page.goto(path);
    const more = page.getByRole("button", { name: `More actions for ${title}` });
    await expect(more).toBeVisible();
    const box = await more.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  }

  await page.goto("/calendar");
  await expect(page.getByRole("button", { name: /^More actions for / })).toHaveCount(0);
});

test("phone row action sheet saves, offers Undo, reopens active status, handles errors, and restores focus", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "phone-sheet", name: "Phone Sheet Owner" });
  await seedEntries(page, [
    { title: "First inbox" },
    { title: "Second inbox" },
    { title: "Today errand", date: TODAY },
    { title: "Parked waiting", status: "waiting" },
  ]);

  // Closing the sheet without acting returns focus to its button.
  await page.goto("/inbox");
  const firstMore = page.getByRole("button", { name: "More actions for First inbox" });
  await firstMore.click();
  const sheet = page.getByRole("dialog", { name: "Actions for First inbox" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Re-date" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Waiting" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Someday" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Drop" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close actions for First inbox" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(firstMore).toBeFocused();

  // Moving to Waiting saves, closes the sheet, offers Undo, and moves focus off body.
  await firstMore.click();
  await sheet.getByRole("button", { name: "Waiting" }).click();
  await expect(sheet).toHaveCount(0);
  const toast = page.getByRole("status");
  await expect(toast).toContainText('Moved "First inbox" to Waiting');
  await expect(page.locator("[data-entry-trigger]").filter({ hasText: "First inbox" })).toHaveCount(
    0,
  );
  await expect(
    page.locator("[data-entry-trigger]").filter({ hasText: "Second inbox" }),
  ).toBeFocused();
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(
    page.locator("[data-entry-trigger]").filter({ hasText: "First inbox" }),
  ).toBeVisible();

  // Re-dating from Today works inside the sheet.
  await page.goto("/today");
  await page.getByRole("button", { name: "More actions for Today errand" }).click();
  const todaySheet = page.getByRole("dialog", { name: "Actions for Today errand" });
  await todaySheet.getByRole("button", { name: "Re-date" }).click();
  await todaySheet.getByRole("button", { name: "Tomorrow" }).click();
  await expect(todaySheet).toHaveCount(0);
  await expect(toast).toContainText("Today errand");

  // Reopening an active status from the sheet.
  await page.goto("/waiting");
  await page.getByRole("button", { name: "More actions for Parked waiting" }).click();
  const waitingSheet = page.getByRole("dialog", { name: "Actions for Parked waiting" });
  const reopenWaiting = waitingSheet.getByRole("button", { name: "Reopen from Waiting" });
  await expect(reopenWaiting).toHaveAttribute("aria-pressed", "true");
  await reopenWaiting.click();
  await expect(waitingSheet).toHaveCount(0);
  await expect(toast).toContainText('Reopened "Parked waiting"');

  // Failed action keeps the sheet open and shows an alert.
  await page.goto("/inbox");
  await page.route("**/v1/entries/*", async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({ status: 500, json: { error: "Boom" } });
      return;
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "More actions for First inbox" }).click();
  const failingSheet = page.getByRole("dialog", { name: "Actions for First inbox" });
  await failingSheet.getByRole("button", { name: "Drop" }).click();
  await expect(failingSheet).toBeVisible();
  await expect(failingSheet.getByRole("alert")).toContainText("Could not update entry.");
});

test("active desktop row actions use tint instead of primary in dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await signUpToToday(page, { prefix: "active-tint", name: "Tint Owner" });
  await seedEntries(page, [
    { title: "Waiting item", status: "waiting" },
    { title: "Someday item", status: "someday" },
    { title: "Dropped item", status: "dropped" },
  ]);

  await page.goto("/all");
  const primaryBg = await page
    .getByRole("button", { name: "New entry" })
    .evaluate((el) => getComputedStyle(el).backgroundColor);

  for (const label of [
    "Reopen Waiting item from Waiting",
    "Reopen Someday item from Someday",
    "Reopen Dropped item",
  ]) {
    const btn = page.getByRole("button", { name: label, pressed: true });
    await expect(btn).toBeVisible();
    const activeBg = await btn.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(activeBg).not.toBe(primaryBg);
  }
});
