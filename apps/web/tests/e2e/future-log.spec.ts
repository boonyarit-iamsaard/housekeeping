import { addCalendarMonths } from "@housekeeping/domain/entry";
import { expect, test } from "@playwright/test";
import {
  chooseDate,
  chooseOption,
  localToday,
  openView,
  seedEntries,
  signUpToToday,
} from "./helpers.ts";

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
  await openView(mainNav, "Future Log");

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
  await expect(targetSection.getByRole("button", { name: /^Don't add to / })).toBeVisible();

  // Clearing the month chip routes the captured entry to Inbox instead of that month.
  await targetSection.getByRole("button", { name: /^Don't add to / }).click();
  await expect(targetSection.getByText("Adds to Inbox", { exact: true })).toBeVisible();
  await targetSection.getByLabel("Entry title").fill("Cleared future chip note");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(mainNav.getByLabel("1 in Inbox")).toBeVisible();
  await expect(targetSection.getByText("Cleared future chip note")).toHaveCount(0);

  // After submit, QuickCapture resets to the month chip for adding directly into the month.
  await expect(targetSection.getByRole("button", { name: /^Don't add to / })).toBeVisible();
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
  let detail = page.getByRole("dialog", { name: "Entry details" });
  await detail.getByRole("button", { name: "Day", exact: true }).click();
  await chooseDate(detail.getByRole("button", { name: /^Date:/ }), `${targetMonth}-01`);
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  await targetSection.getByLabel("Entry title").fill("Mid-month dentist");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(targetSection.getByText("Mid-month dentist")).toBeVisible();
  await targetSection.getByText("Mid-month dentist").click();
  detail = page.getByRole("dialog", { name: "Entry details" });
  await detail.getByRole("button", { name: "Day", exact: true }).click();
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

  // Month-precision entries omit the redundant month date under their own month heading.
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" }).format(
    new Date(Number(targetMonth.slice(0, 4)), Number(targetMonth.slice(5, 7)) - 1, 1),
  );
  await expect(targetSection.locator("ul > li").nth(0)).not.toContainText(monthLabel);

  // Capture an entry in a future year beyond the 12-month horizon via global capture + detail edit.
  await page.getByRole("button", { name: "New entry" }).click();
  const captureDialog = page.getByRole("dialog", { name: "Add to Inbox" });
  await captureDialog.getByLabel("Entry title").fill("Sabbatical planning");
  await captureDialog.getByLabel("Entry title").press("Enter");
  await expect(captureDialog).toBeHidden();

  await openView(mainNav, "Inbox");
  await page.getByText("Sabbatical planning").click();
  detail = page.getByRole("dialog", { name: "Entry details" });
  await detail.getByRole("button", { name: "Month", exact: true }).click();
  await chooseDate(detail.getByRole("button", { name: /^Date:/ }), futureYearMonth);
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("table", { name: "Inbox entries" }).getByText("Sabbatical planning"),
  ).toBeHidden();
  await expect(detail.getByLabel("Title")).toHaveValue("Cleared future chip note");
  await page.keyboard.press("Escape");
  await expect(detail).toHaveCount(0);

  // Return to Future Log and jump to the future year section.
  await openView(mainNav, "Future Log");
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

  await chooseOption(page.getByLabel("Filter by tag"), "#travel");
  await expect(entries).toHaveCount(1);
  await page.reload();
  await expect(page.getByText("Book flights")).toBeVisible();
  await expect(entries).toHaveCount(1);

  await chooseOption(page.getByLabel("Filter by area"), "Work");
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

  await openView(mobileNav, "Future Log");
});

test("stacked Escape dismisses only the topmost overlay across Future Log, detail sheet, popover, and global capture", async ({
  page,
}) => {
  const targetMonth = addCalendarMonths(localToday().slice(0, 7), 1);

  await signUpToToday(page, { prefix: "escape-stack", name: "Escape Stack Owner" });

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "Future Log");

  // Open inline month capture and create an entry (keeping inline capture open).
  const targetSection = page.locator(`section[data-month="${targetMonth}"]`);
  await targetSection.getByRole("button", { name: /Add entry to/ }).click();
  await targetSection.getByLabel("Entry title").fill("Stacked escape entry");
  await targetSection.getByLabel("Entry title").press("Enter");
  await expect(targetSection.getByText("Stacked escape entry")).toBeVisible();
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeVisible();

  // Open Entry detail sheet on top of inline month capture; Escape closes only the detail sheet.
  await targetSection.getByText("Stacked escape entry").click();
  const detail = page.getByRole("dialog", { name: "Entry details" });
  await expect(detail).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeVisible();

  // Open QuickDatePopover on top of inline month capture; Escape closes only the popover.
  await targetSection.getByRole("button", { name: "Re-date Stacked escape entry" }).click();
  await expect(targetSection.getByRole("group", { name: "Date options" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(targetSection.getByRole("group", { name: "Date options" })).toBeHidden();
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeVisible();

  // Next Escape closes the inline month capture itself.
  await page.keyboard.press("Escape");
  await expect(targetSection.getByRole("button", { name: "Cancel" })).toBeHidden();

  // Closing it, by Escape or Cancel, leaves the keyboard on the month's Add button.
  const add = targetSection.getByRole("button", { name: /Add entry to/ });
  await expect(add).toBeFocused();
  await add.press("Enter");
  await expect(targetSection.getByLabel("Entry title")).toBeFocused();
  await targetSection.getByRole("button", { name: "Cancel" }).click();
  await expect(add).toBeFocused();

  // Global capture dialog closes on Escape.
  await page.getByRole("button", { name: "New entry" }).click();
  const captureDialog = page.getByRole("dialog", { name: "Add to Inbox" });
  await expect(captureDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(captureDialog).toBeHidden();
});

test("future log counts entries by year and month, and marks the current month", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 10, 18, 10));
  await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });
  await seedEntries(page, [
    { title: "Book flights", date: "2026-12" },
    { title: "Renew lease", date: "2027-02" },
    { title: "Pay school fees", date: "2027-02-10" },
    { title: "Service the car", date: "2027-03" },
  ]);
  await page.goto("/future-log");

  const heading2026 = page.getByRole("heading", { name: "2026", exact: true });
  await expect(heading2026.locator("..")).toContainText("1 entry");
  await expect(page.locator('[data-year="2027"]').getByText("3 entries")).toBeVisible();
  const february = page.locator('section[data-month="2027-02"]');
  await expect(february.getByText("2 entries", { exact: true })).toBeVisible();
  await expect(page.locator('section[data-month="2027-01"]')).toContainText("No entries planned");

  await expect(page.getByRole("heading", { name: "November 2026" })).toHaveAttribute(
    "aria-current",
    "date",
  );
  await expect(page.getByRole("heading", { name: "February 2027" })).not.toHaveAttribute(
    "aria-current",
  );
});

test("future log shows loading, a retryable error, and hints that keep the months usable", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });
  const initialGate = Promise.withResolvers<void>();
  let shouldFail = true;
  await page.route(/\/v1\/entries\?.*view=future-log/, async (route) => {
    await initialGate.promise;
    await (shouldFail ? route.fulfill({ status: 500, json: { error: "Boom" } }) : route.continue());
  });

  await page.goto("/future-log");
  await expect(page.getByRole("status").filter({ hasText: "Loading Future Log" })).toBeVisible();
  initialGate.resolve();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Could not load Future Log entries.", { timeout: 15_000 });
  await expect(page.locator("section[data-month]")).toHaveCount(0);
  shouldFail = false;
  await alert.getByRole("button", { name: "Retry" }).click();

  await expect(page.getByText("Nothing planned yet.")).toBeVisible();
  await expect(alert).toHaveCount(0);
  await expect(page.locator("section[data-month]")).toHaveCount(13);

  const month = addCalendarMonths(localToday().slice(0, 7), 1);
  const section = page.locator(`section[data-month="${month}"]`);
  await section.getByRole("button", { name: /Add entry to/ }).click();
  await section.getByLabel("Entry title").fill("Book flights");
  await section.getByLabel("Entry title").press("Enter");
  await expect(section.getByText("Book flights")).toBeVisible();
  await expect(section.getByLabel("Entry title")).toBeVisible();
  await expect(page.getByText("Nothing planned yet.")).toHaveCount(0);

  await chooseOption(page.getByLabel("Filter by area"), "Work");
  await expect(page.getByText("No entries match your filters.")).toBeVisible();
  await expect(page.locator("section[data-month]")).toHaveCount(13);
});

for (const [layout, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test(`future log keeps the year in sight above a chosen month on ${layout}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.clock.setFixedTime(new Date(2026, 10, 18, 10));
    await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });
    await seedEntries(
      page,
      ["2027-01", "2027-02", "2027-03", "2027-04"].flatMap((date) =>
        Array.from({ length: 12 }, (_, index) => ({ title: `Plan ${index}`, date })),
      ),
    );
    await page.goto("/future-log?month=2027-03");

    const year = page.getByRole("heading", { name: "2027", exact: true });
    const month = page.getByRole("heading", { name: "March 2027" });
    await expect(month).toBeInViewport();
    await expect(year).toBeInViewport({ ratio: 1 });
    await expect(async () => {
      const yearRow = await year.locator("..").boundingBox();
      const card = await page.locator('section[data-month="2027-03"]').boundingBox();
      if (yearRow === null || card === null) {
        throw new Error("The year or the month is not on the page.");
      }
      expect(yearRow.y + yearRow.height).toBeLessThanOrEqual(card.y);
      expect(card.y).toBeLessThan(viewport.height / 2);
    }).toPass({ timeout: 5000 });
  });
}

test("future log fits a small phone, also while adding to an empty month", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });
  await page.goto("/future-log");
  const month = addCalendarMonths(localToday().slice(0, 7), 2);
  await page
    .locator(`section[data-month="${month}"]`)
    .getByRole("button", { name: /Add entry to/ })
    .click();
  await expect(page.getByLabel("Entry title")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("future log shows the whole name of a chosen empty month on a 360px phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.setFixedTime(new Date(2026, 11, 28, 10));
  await signUpToToday(page, { prefix: "future-log", name: "Future Log Owner" });
  await page.goto("/future-log?month=2027-09");
  const heading = page.getByRole("heading", { name: "September 2027" });
  await expect(heading).toHaveAttribute("aria-current", "true");
  expect(await heading.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});
