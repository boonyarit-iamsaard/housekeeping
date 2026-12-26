import { randomUUID } from "node:crypto";
import { addCalendarDays } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

function localToday() {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function signUpToToday(page: Page) {
  const email = `reset-${randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Reset Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct horse battery staple");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
}

async function createStaleEntry(page: Page, title: string) {
  const tenDaysAgo = addCalendarDays(localToday(), -10);
  const input = page.getByLabel("Entry title");
  await input.fill(title);
  await input.press("Enter");
  await expect(page.getByText(title)).toBeVisible();

  await page.getByText(title).click();
  const detail = page.getByRole("dialog", { name: "Edit entry" });
  await expect(detail).toBeVisible();
  await detail.getByLabel("Date value").fill(tenDaysAgo);
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();
}

test("desktop weekly reset: stale badge, month quick-date, waiting/someday chips, inline triage", async ({
  page,
}) => {
  await signUpToToday(page);

  await createStaleEntry(page, "Renew passport");

  // Live Stale badge appears in the desktop sidebar's Review group.
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(mainNav.getByLabel("1 Stale")).toBeVisible();

  // Navigate to Stale: entry is listed, no inline quick-add input, global capture still works.
  await mainNav.getByRole("link", { name: /Stale/ }).click();
  await expect(page).toHaveURL(/\/stale$/);
  await expect(page.getByText("Renew passport")).toBeVisible();
  await expect(page.getByLabel("Entry title")).toHaveCount(0);

  await page.getByRole("button", { name: "New entry" }).click();
  const captureDialog = page.getByRole("dialog", { name: "Capture entry" });
  await captureDialog.getByLabel("Entry title").fill("Global capture from stale");
  await captureDialog.getByLabel("Entry title").press("Enter");
  await expect(captureDialog).toBeHidden();
  await expect(mainNav.getByLabel("1 in Inbox")).toBeVisible();

  // Open quick-date popover: time input shows only in Day mode, not Month mode.
  await page.getByRole("button", { name: "Re-date Renew passport" }).click();
  await expect(page.getByLabel("Custom time")).toBeVisible();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expect(page.getByLabel("Custom time")).toHaveCount(0);
  await expect(page.getByLabel("Custom month")).toBeVisible();

  // Apply a future month via the Month precision control to clear the entry from Stale.
  const nextYearMonth = `${Number(localToday().slice(0, 4)) + 1}-01`;
  await page.getByLabel("Custom month").fill(nextYearMonth);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Renew passport")).toBeHidden();
  await expect(mainNav.getByLabel("1 Stale")).toHaveCount(0);

  // Waiting view: clearable Waiting default chip.
  await mainNav.getByRole("link", { name: "Waiting" }).click();
  await expect(page).toHaveURL(/\/waiting$/);
  await expect(page.getByRole("button", { name: "Clear default status" })).toBeVisible();
  await page.getByLabel("Entry title").fill("Await landlord reply");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Await landlord reply")).toBeVisible();

  // Clearing the Waiting chip routes the next capture to Inbox.
  await page.getByRole("button", { name: "Clear default status" }).click();
  await page.getByLabel("Entry title").fill("Cleared chip inbox note");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Cleared chip inbox note")).toBeHidden();
  await expect(mainNav.getByLabel("2 in Inbox")).toBeVisible();

  // Someday view: clearable Someday default chip.
  await mainNav.getByRole("link", { name: "Someday" }).click();
  await expect(page).toHaveURL(/\/someday$/);
  await expect(page.getByRole("button", { name: "Clear default status" })).toBeVisible();
  await page.getByLabel("Entry title").fill("Learn woodworking");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Learn woodworking")).toBeVisible();

  // 1-click inline transitions: Inbox -> Waiting -> Someday -> Drop.
  await mainNav.getByRole("link", { name: /Inbox/ }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByText("Global capture from stale")).toBeVisible();
  await page.getByRole("button", { name: "Move Global capture from stale to Waiting" }).click();
  await expect(page.getByText("Global capture from stale")).toBeHidden();

  // Day mode + Time Apply moves entry to Today with time; Clear (Inbox) clears date and time.
  await expect(page.getByText("Cleared chip inbox note")).toBeVisible();
  await page.getByRole("button", { name: "Re-date Cleared chip inbox note" }).click();
  await page.getByLabel("Custom date").fill(localToday());
  await page.getByLabel("Custom time").fill("14:30");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Cleared chip inbox note")).toBeHidden();

  await mainNav.getByRole("link", { name: "Today" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByText("Cleared chip inbox note")).toBeVisible();
  await expect(page.getByText("14:30")).toBeVisible();
  await page.getByRole("button", { name: "Re-date Cleared chip inbox note" }).click();
  await page.getByRole("menuitem", { name: "Clear (Inbox)" }).click();
  await expect(page.getByText("Cleared chip inbox note")).toBeHidden();

  await mainNav.getByRole("link", { name: /Inbox/ }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByText("Cleared chip inbox note")).toBeVisible();
  await expect(page.getByText("14:30")).toHaveCount(0);

  await mainNav.getByRole("link", { name: "Waiting" }).click();
  await expect(page.getByText("Global capture from stale")).toBeVisible();
  await page.getByRole("button", { name: "Move Global capture from stale to Someday" }).click();
  await expect(page.getByText("Global capture from stale")).toBeHidden();

  await mainNav.getByRole("link", { name: "Someday" }).click();
  await expect(page.getByText("Global capture from stale")).toBeVisible();
  await page.getByRole("button", { name: "Drop Global capture from stale" }).click();
  await expect(page.getByText("Global capture from stale")).toBeHidden();

  // 1-tap Done inside a review view removes the entry from Someday.
  await page.getByRole("button", { name: "Mark Learn woodworking done" }).click();
  await expect(page.getByText("Learn woodworking")).toBeHidden();
});

test("mobile weekly reset: More menu badge, navigation links, and 1-tap Drop", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page);

  await createStaleEntry(page, "Fix leaky faucet");

  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  const moreButton = mobileNav.getByRole("button", { name: /More/ });
  await expect(moreButton).toBeVisible();
  await expect(mobileNav.getByLabel("1 Stale")).toBeVisible();

  // Open More sheet and verify all review/archive links are reachable.
  await moreButton.click();
  const moreSheet = page.getByRole("dialog", { name: "More views" });
  await expect(moreSheet).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "Waiting" })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "Someday" })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: /Stale/ })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "All" })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "Areas" })).toBeVisible();

  // Navigate to Stale, drop the entry via 1-tap inline action, and verify badge clears.
  await moreSheet.getByRole("link", { name: /Stale/ }).click();
  await expect(page).toHaveURL(/\/stale$/);
  await expect(page.getByText("Fix leaky faucet")).toBeVisible();
  await page.getByRole("button", { name: "Drop Fix leaky faucet" }).click();
  await expect(page.getByText("Fix leaky faucet")).toBeHidden();
  await expect(mobileNav.getByLabel("1 Stale")).toHaveCount(0);
});
