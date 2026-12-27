import { addCalendarMonths } from "@housekeeping/domain/entry";
import { expect, test } from "@playwright/test";
import { chooseDate, localToday, seedEntries, signUpToToday } from "./helpers.ts";

test("future log: 12-month horizon, inline month capture, ordering, year jump, and closed toggle", async ({
  page,
}) => {
  const today = localToday();
  const currentMonth = today.slice(0, 7);
  const targetMonth = addCalendarMonths(currentMonth, 2);
  const futureYear = String(Number(today.slice(0, 4)) + 2);
  const futureYearMonth = `${futureYear}-06`;

  await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await mainNav.getByRole("link", { name: "Future Log" }).click();
  await expect(page).toHaveURL(/\/future-log$/);
  await expect(page.getByRole("heading", { name: "Future Log" })).toBeVisible();

  // Renders current month + next 12 months (13 sections total), each with an inline + Add button.
  const monthSections = page.locator("section[data-month]");
  await expect(monthSections).toHaveCount(13);
  for (let offset = 0; offset <= 12; offset += 1) {
    const month = addCalendarMonths(currentMonth, offset);
    const section = page.locator(`section[data-month="${month}"]`);
    await expect(section).toBeVisible();
    await expect(section.getByRole("button", { name: /Add entry to/ })).toBeVisible();
  }

  // Inline + Add on an empty future month pre-fills YYYY-MM as a 1-click clearable chip.
  const targetSection = page.locator(`section[data-month="${targetMonth}"]`);
  await targetSection.getByRole("button", { name: /Add entry to/ }).click();
  await expect(targetSection.getByRole("button", { name: "Clear default date" })).toBeVisible();

  // Clearing the month chip routes the captured entry to Inbox instead of that month.
  await targetSection.getByRole("button", { name: "Clear default date" }).click();
  await expect(targetSection.getByText("Inbox", { exact: true })).toBeVisible();
  await targetSection.getByLabel("Entry title").fill("Cleared future chip note");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(mainNav.getByLabel("1 in Inbox")).toBeVisible();
  await expect(targetSection.getByText("Cleared future chip note")).toHaveCount(0);

  // After submit, QuickCapture resets to the month chip for adding directly into the month.
  await expect(targetSection.getByRole("button", { name: "Clear default date" })).toBeVisible();
  await targetSection.getByLabel("Entry title").fill("Book summer flights");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(targetSection.getByText("Book summer flights")).toBeVisible();

  // Add a Waiting month-precision entry and two day-dated entries (1st and 15th) in the same month.
  await targetSection.getByLabel("Entry title").fill("Await visa renewal");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(targetSection.getByText("Await visa renewal")).toBeVisible();
  await targetSection.getByRole("button", { name: "Move Await visa renewal to Waiting" }).click();
  await expect(targetSection.getByText("Waiting", { exact: true })).toBeVisible();

  await targetSection.getByLabel("Entry title").fill("First of month review");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(targetSection.getByText("First of month review")).toBeVisible();
  await targetSection.getByText("First of month review").click();
  let detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByRole("button", { name: "day", exact: true }).click();
  await chooseDate(detail.getByRole("button", { name: /^Date:/ }), `${targetMonth}-01`);
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  await targetSection.getByLabel("Entry title").fill("Mid-month dentist");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(targetSection.getByText("Mid-month dentist")).toBeVisible();
  await targetSection.getByText("Mid-month dentist").click();
  detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByRole("button", { name: "day", exact: true }).click();
  await chooseDate(detail.getByRole("button", { name: /^Date:/ }), `${targetMonth}-15`);
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  // Month-precision entries appear above day-dated entries (even the 1st of the month).
  const orderedTexts = await targetSection.locator("ul > li").allTextContents();
  expect(orderedTexts).toHaveLength(4);
  expect(orderedTexts[0]).toContain("Book summer flights");
  expect(orderedTexts[1]).toContain("Await visa renewal");
  expect(orderedTexts[2]).toContain("First of month review");
  expect(orderedTexts[3]).toContain("Mid-month dentist");

  // Capture an entry in a future year beyond the 12-month horizon via global capture + detail edit.
  await page.getByRole("button", { name: "New entry" }).click();
  const captureDialog = page.getByRole("dialog", { name: "Capture entry" });
  await captureDialog.getByLabel("Entry title").fill("Sabbatical planning");
  await captureDialog.getByLabel("Entry title").press("Enter");
  await expect(captureDialog).toBeHidden();

  await mainNav.getByRole("link", { name: /Inbox/ }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await page.getByText("Sabbatical planning").click();
  detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByRole("button", { name: "month", exact: true }).click();
  await chooseDate(detail.getByRole("button", { name: /^Date:/ }), futureYearMonth);
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  // Return to Future Log and jump to the future year section.
  await mainNav.getByRole("link", { name: "Future Log" }).click();
  await expect(page).toHaveURL(/\/future-log$/);
  const yearJumpNav = page.getByRole("navigation", { name: "Jump to year" });
  await expect(yearJumpNav.getByRole("button", { name: futureYear })).toBeVisible();
  await yearJumpNav.getByRole("button", { name: futureYear }).click();

  const futureYearSection = page.locator(`[data-year="${futureYear}"]`);
  await expect(futureYearSection).toBeInViewport();
  await expect(futureYearSection.getByText("Sabbatical planning")).toBeVisible();

  // Mark one entry Done and another Dropped; both disappear until Show Done & Dropped is toggled.
  await targetSection.getByRole("button", { name: "Mark First of month review done" }).click();
  await expect(targetSection.getByText("First of month review")).toBeHidden();

  await targetSection.getByRole("button", { name: "Drop Mid-month dentist" }).click();
  await expect(targetSection.getByText("Mid-month dentist")).toBeHidden();

  const toggle = page.getByLabel("Show Done & Dropped");
  await toggle.check();
  await expect(targetSection.getByText("First of month review")).toBeVisible();
  await expect(targetSection.getByText("Mid-month dentist")).toBeVisible();
  await expect(targetSection.getByText("Dropped", { exact: true })).toBeVisible();

  await toggle.uncheck();
  await expect(targetSection.getByText("First of month review")).toBeHidden();
  await expect(targetSection.getByText("Mid-month dentist")).toBeHidden();
});

test("future log filters live in the address, and invalid values fall back to defaults", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });
  const month = addCalendarMonths(localToday().slice(0, 7), 1);
  await seedEntries(page, [
    { title: "Book flights", date: month, tags: ["travel"] },
    { title: "Renew lease", date: month },
  ]);
  await page.goto("/future-log?areaId=nope&tagId=1");
  const entries = page.locator("[data-entry-trigger]");
  await expect(entries).toHaveCount(2);

  await page.getByLabel("Filter by tag").selectOption({ label: "#travel" });
  await expect(entries).toHaveCount(1);
  await page.reload();
  await expect(page.getByText("Book flights")).toBeVisible();
  await expect(entries).toHaveCount(1);

  await page.getByLabel("Filter by area").selectOption({ label: "Work" });
  await expect(entries).toHaveCount(0);
  await page.goBack();
  await expect(entries).toHaveCount(1);
  await page.goForward();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(entries).toHaveCount(2);
  await expect(page).toHaveURL(/\/future-log$/);
});

test("mobile navigation exposes Future Log in the 4-tab bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });

  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(mobileNav.getByRole("link", { name: "Today" })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: /Inbox/ })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: "Future Log" })).toBeVisible();
  await expect(mobileNav.getByRole("button", { name: /More/ })).toBeVisible();

  await mobileNav.getByRole("link", { name: "Future Log" }).click();
  await expect(page).toHaveURL(/\/future-log$/);
  await expect(page.getByRole("heading", { name: "Future Log" })).toBeVisible();
});

test("stacked Escape dismisses only the topmost overlay across Future Log, detail sheet, popover, and global capture", async ({
  page,
}) => {
  const targetMonth = addCalendarMonths(localToday().slice(0, 7), 1);

  await signUpToToday(page, { prefix: "escape-stack", name: "Escape Stack Owner" });

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await mainNav.getByRole("link", { name: "Future Log" }).click();
  await expect(page).toHaveURL(/\/future-log$/);

  // Open inline month capture and create an entry (keeping inline capture open).
  const targetSection = page.locator(`section[data-month="${targetMonth}"]`);
  await targetSection.getByRole("button", { name: /Add entry to/ }).click();
  await targetSection.getByLabel("Entry title").fill("Stacked escape entry");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(targetSection.getByText("Stacked escape entry")).toBeVisible();
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeVisible();

  // Open Entry detail sheet on top of inline month capture; Escape closes only the detail sheet.
  await targetSection.getByText("Stacked escape entry").click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeVisible();

  // Open QuickDatePopover on top of inline month capture; Escape closes only the popover.
  await targetSection.getByRole("button", { name: "Re-date Stacked escape entry" }).click();
  await expect(targetSection.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(targetSection.getByRole("menu")).toBeHidden();
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeVisible();

  // Next Escape closes the inline month capture itself.
  await page.keyboard.press("Escape");
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeHidden();

  // Global capture dialog closes on Escape.
  await page.getByRole("button", { name: "New entry" }).click();
  const captureDialog = page.getByRole("dialog", { name: "Capture entry" });
  await expect(captureDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(captureDialog).toBeHidden();
});
