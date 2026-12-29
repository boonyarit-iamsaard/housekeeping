import { addCalendarDays, addCalendarMonths } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  chooseDate,
  expectChosen,
  localToday,
  openView,
  pickDate,
  shownDate,
  signUpToToday,
} from "./helpers.ts";

async function createStaleEntry(page: Page, title: string) {
  const tenDaysAgo = addCalendarDays(localToday(), -10);
  const input = page.getByLabel("Entry title");
  await input.fill(title);
  await input.press("Enter");
  await expect(page.getByText(title)).toBeVisible();

  await page.getByText(title).click();
  const detail = page
    .getByRole("complementary", { name: "Entry details" })
    .or(page.getByRole("dialog", { name: "Entry details" }));
  await expect(detail).toBeVisible();
  await chooseDate(detail.getByRole("button", { name: /^Date:/ }), tenDaysAgo);
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();
}

test("desktop weekly reset: stale badge, month quick-date, waiting/someday chips, inline triage", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "reset", name: "Reset Owner" });

  await createStaleEntry(page, "Renew passport");

  // Live Stale badge appears in the desktop sidebar's Review group.
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(mainNav.getByLabel("1 Stale")).toBeVisible();

  // Navigate to Stale: entry is listed, no inline quick-add input, global capture still works.
  await openView(mainNav, "Stale");
  await expect(
    page.getByRole("table", { name: "Stale entries" }).getByText("Renew passport"),
  ).toBeVisible();
  await expect(page.getByLabel("Entry title")).toHaveCount(0);

  await page.getByRole("button", { name: "New entry" }).click();
  const captureDialog = page.getByRole("dialog", { name: "Add to Inbox" });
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
  await pickDate(page.getByLabel("Custom month"), nextYearMonth);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Renew passport", { exact: true })).toBeHidden();
  await expect(mainNav.getByLabel("1 Stale")).toHaveCount(0);

  // Waiting view: clearable Waiting default chip.
  await openView(mainNav, "Waiting");
  await expect(page.getByRole("button", { name: "Don't add to Waiting" })).toBeVisible();
  await page.getByLabel("Entry title").fill("Await landlord reply");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Await landlord reply")).toBeVisible();

  // Clearing the Waiting chip routes the next capture to Inbox.
  await page.getByRole("button", { name: "Don't add to Waiting" }).click();
  await page.getByLabel("Entry title").fill("Cleared chip inbox note");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Cleared chip inbox note", { exact: true })).toBeHidden();
  await expect(mainNav.getByLabel("2 in Inbox")).toBeVisible();

  // Someday view: clearable Someday default chip.
  await openView(mainNav, "Someday");
  await expect(page.getByRole("button", { name: "Don't add to Someday" })).toBeVisible();
  await page.getByLabel("Entry title").fill("Learn woodworking");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Learn woodworking")).toBeVisible();

  // 1-click inline transitions: Inbox -> Waiting -> Someday -> Drop.
  await openView(mainNav, "Inbox");
  await expect(page.getByText("Global capture from stale", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Move Global capture from stale to Waiting" }).click();
  await expect(page.getByText("Global capture from stale", { exact: true })).toBeHidden();

  // Day mode + Time Apply moves entry to Today with time; Clear (Inbox) clears date and time.
  await expect(page.getByText("Cleared chip inbox note", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Re-date Cleared chip inbox note" }).click();
  await pickDate(page.getByLabel("Custom date"), localToday());
  await page.getByLabel("Custom time").fill("14:30");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Cleared chip inbox note", { exact: true })).toBeHidden();

  await openView(mainNav, "Today");
  await expect(page.getByText("Cleared chip inbox note", { exact: true })).toBeVisible();
  await expect(page.getByText("14:30")).toBeVisible();
  await page.getByRole("button", { name: "Re-date Cleared chip inbox note" }).click();
  await page
    .getByRole("group", { name: "Date options" })
    .getByRole("button", { name: "Clear (Inbox)" })
    .click();
  await expect(page.getByText("Cleared chip inbox note", { exact: true })).toBeHidden();

  await openView(mainNav, "Inbox");
  await expect(page.getByText("Cleared chip inbox note", { exact: true })).toBeVisible();
  await expect(page.getByText("14:30")).toHaveCount(0);

  await openView(mainNav, "Waiting");
  await expect(page.getByText("Global capture from stale", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Move Global capture from stale to Someday" }).click();
  await expect(page.getByText("Global capture from stale", { exact: true })).toBeHidden();

  await openView(mainNav, "Someday");
  await expect(page.getByText("Global capture from stale", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Drop Global capture from stale" }).click();
  await expect(page.getByText("Global capture from stale", { exact: true })).toBeHidden();

  // 1-tap Done inside a review view removes the entry from Someday.
  await page.getByRole("button", { name: "Mark Learn woodworking done" }).click();
  await expect(page.getByText("Learn woodworking", { exact: true })).toBeHidden();
});

test("a Waiting entry with a past date shows in Today, marked as Waiting and not overdue", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "waiting", name: "Waiting Owner" });
  await createStaleEntry(page, "Chase landlord");

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(mainNav.getByLabel("1 Stale")).toBeVisible();
  await page.getByRole("button", { name: "Move Chase landlord to Waiting" }).click();
  await expect(mainNav.getByLabel("1 Stale")).toHaveCount(0);

  await page.reload();
  const row = page
    .getByRole("list", { name: "Planned" })
    .getByRole("listitem")
    .filter({ hasText: "Chase landlord" });
  await expect(row).toHaveCount(1);
  await expect(row.getByText("Waiting", { exact: true })).toBeVisible();
  await expect(row.getByText(/overdue|Stale/)).toHaveCount(0);
});

test("mobile weekly reset: More menu badge, navigation links, and 1-tap Drop", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "reset", name: "Reset Owner" });

  await createStaleEntry(page, "Fix leaky faucet");

  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  const moreButton = mobileNav.getByRole("button", { name: /More/ });
  await expect(moreButton).toBeVisible();
  await expect(mobileNav.getByRole("button", { name: "More, 1 Stale" })).toBeVisible();

  // Open More sheet, verify Escape closes it, then reopen and verify all review/archive links.
  await moreButton.click();
  const moreSheet = page.getByRole("dialog", { name: "More views" });
  await expect(moreSheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(moreSheet).toBeHidden();

  await moreButton.click();
  await expect(moreSheet).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "Waiting" })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "Someday" })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: /Stale/ })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "All" })).toBeVisible();
  await expect(moreSheet.getByRole("link", { name: "Areas" })).toBeVisible();

  // Navigate to Stale, open the entry bottom sheet, drop via sheet action, and verify badge clears.
  await openView(moreSheet, "Stale");
  await expect(page.getByText("Fix leaky faucet", { exact: true })).toBeVisible();
  await page.getByText("Fix leaky faucet", { exact: true }).click();
  const detailSheet = page.getByRole("dialog", { name: "Entry details" });
  await expect(detailSheet).toBeVisible();
  await detailSheet.getByRole("button", { name: "Drop", exact: true }).click();
  await expect(detailSheet).toBeHidden();
  await expect(page.getByText("Fix leaky faucet", { exact: true })).toBeHidden();
  await expect(mobileNav.getByLabel("1 Stale")).toHaveCount(0);
});

test("date and time precision transitions match between quick date popover and detail sheet", async ({
  page,
}) => {
  const today = localToday();
  const currentMonth = today.slice(0, 7);
  const nextMonth = addCalendarMonths(currentMonth, 1);

  await signUpToToday(page, { prefix: "precision", name: "Precision Owner" });

  // Capture a task for today, then give it a future-month precision date via QuickDatePopover.
  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Plan quarterly review");
  await todayInput.press("Enter");
  await expect(page.getByText("Plan quarterly review", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Re-date Plan quarterly review" }).click();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await pickDate(page.getByLabel("Custom month"), nextMonth);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Plan quarterly review", { exact: true })).toBeHidden();

  // Open Future Log so the month-precision entry is visible.
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "Future Log");
  await expect(page.getByText("Plan quarterly review", { exact: true })).toBeVisible();

  // QuickDatePopover: Month -> Day preserves the chosen non-current month as YYYY-MM-01.
  await page.getByRole("button", { name: "Re-date Plan quarterly review" }).click();
  await page.getByRole("button", { name: "Day", exact: true }).click();
  await expectChosen(page.getByLabel("Custom date"), `${nextMonth}-01`);

  // Switching Day (with time) -> Month clears time and preserves the month.
  await page.getByLabel("Custom time").fill("10:30");
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expectChosen(page.getByLabel("Custom month"), nextMonth);
  await page.getByRole("button", { name: "Day", exact: true }).click();
  await expectChosen(page.getByLabel("Custom date"), `${nextMonth}-01`);
  await expect(page.getByLabel("Custom time")).toHaveValue("");

  // QuickDatePopover: switching to current month then Day defaults to today.
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await pickDate(page.getByLabel("Custom month"), currentMonth);
  await page.getByRole("button", { name: "Day", exact: true }).click();
  await expectChosen(page.getByLabel("Custom date"), today);
  await page.keyboard.press("Escape");

  // EntryDetailSheet: month -> day preserves the chosen non-current month as YYYY-MM-01.
  await page.getByText("Plan quarterly review", { exact: true }).click();
  const detail = page
    .getByRole("complementary", { name: "Entry details" })
    .or(page.getByRole("dialog", { name: "Entry details" }));
  await expect(detail.getByRole("button", { name: /^Date:/ })).toHaveText(shownDate(nextMonth));
  await detail.getByRole("button", { name: "Day", exact: true }).click();
  await expect(detail.getByRole("button", { name: /^Date:/ })).toHaveText(
    shownDate(`${nextMonth}-01`),
  );

  // Switching to current month then day defaults to today.
  await detail.getByRole("button", { name: "Month", exact: true }).click();
  await chooseDate(detail.getByRole("button", { name: /^Date:/ }), currentMonth);
  await detail.getByRole("button", { name: "Day", exact: true }).click();
  await expect(detail.getByRole("button", { name: /^Date:/ })).toHaveText(shownDate(today));

  // Switching day (with time) -> month clears time and saves month precision with no time.
  await detail.getByLabel("Time").fill("16:15");
  await detail.getByRole("button", { name: "Month", exact: true }).click();
  await expect(detail.getByRole("button", { name: /^Date:/ })).toHaveText(shownDate(currentMonth));
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  await expect(page.getByText("Plan quarterly review", { exact: true })).toBeVisible();
  await expect(page.getByText("16:15")).toHaveCount(0);
});

test("desktop review opens the next entry on removal, keeps Undo, replaces history, and closes when staying or last", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "advance", name: "Advance Owner" });

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "Inbox");

  const titles = ["Review alpha", "Review beta", "Review gamma", "Review delta"];
  for (const title of titles) {
    const input = page.getByLabel("Entry title");
    await input.fill(title);
    await input.press("Enter");
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  }

  // Sort by Title ascending so the visible order is predictable.
  const table = page.getByRole("table", { name: "Inbox entries" });
  await table.getByRole("button", { name: /^Title/ }).click();
  await expect(table.locator("tbody tr").first()).toContainText("Review alpha");

  const detail = page.getByRole("complementary", { name: "Entry details" });

  // Typo fix keeps the entry in Inbox, so details closes as usual.
  await table.getByText("Review alpha", { exact: true }).click();
  await expect(detail).toBeVisible();
  await detail.getByLabel("Title").fill("Review alpha fixed");
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();
  await expect(table.getByText("Review alpha fixed", { exact: true })).toBeVisible();

  // Re-open first entry and Mark done -> second entry opens with focus on its heading, Undo applies to first.
  await table.getByText("Review alpha fixed", { exact: true }).click();
  await expect(detail.getByLabel("Title")).toHaveValue("Review alpha fixed");
  await detail.getByRole("button", { name: "Mark done" }).click();
  await expect(detail.getByLabel("Title")).toHaveValue("Review beta");
  await expect(detail.getByRole("heading", { level: 2, name: "Review beta" })).toBeFocused();
  const statusToast = page.getByRole("status").filter({ hasText: "Review alpha fixed" });
  await expect(statusToast).toBeVisible();
  await statusToast.getByRole("button", { name: "Undo" }).click();
  await expect(table.getByText("Review alpha fixed", { exact: true })).toBeVisible();
  await expect(detail.getByLabel("Title")).toHaveValue("Review beta");

  // Delete second entry -> third entry opens with focus on its heading.
  await detail.getByRole("button", { name: "Delete" }).click();
  await detail.getByRole("button", { name: "Confirm delete" }).click();
  await expect(detail.getByLabel("Title")).toHaveValue("Review delta");
  await expect(detail.getByRole("heading", { level: 2, name: "Review delta" })).toBeFocused();

  // Browser Back closes details straight to /inbox without stepping through already-reviewed entries.
  await page.goBack();
  await expect(detail).toBeHidden();
  await expect(page).not.toHaveURL(/[?&]entry=/);

  // Dropping delta opens gamma; dropping gamma (the last loaded entry) closes details.
  await table.getByText("Review delta", { exact: true }).click();
  await detail.getByRole("button", { name: "Drop", exact: true }).click();
  await expect(detail.getByLabel("Title")).toHaveValue("Review gamma");
  await expect(detail.getByRole("heading", { level: 2, name: "Review gamma" })).toBeFocused();
  await detail.getByRole("button", { name: "Drop", exact: true }).click();
  await expect(detail).toBeHidden();

  // Re-dating a Waiting entry keeps it in Waiting, so details closes.
  await openView(mainNav, "Waiting");
  const waitingInput = page.getByLabel("Entry title");
  await waitingInput.fill("Wait for quote");
  await waitingInput.press("Enter");
  await expect(page.getByText("Wait for quote", { exact: true })).toBeVisible();
  await page.getByText("Wait for quote", { exact: true }).click();
  await expect(detail).toBeVisible();
  await detail
    .getByRole("group", { name: "Date precision" })
    .getByRole("button", { name: "Day" })
    .click();
  await chooseDate(
    detail.getByRole("button", { name: /^Date:/ }),
    addCalendarDays(localToday(), 2),
  );
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();
  await expect(page.getByText("Wait for quote", { exact: true })).toBeVisible();
});

test("phone review opens the next entry in the sheet and closes after the last entry", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "mreview", name: "Mobile Review" });

  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  await mobileNav.getByRole("button", { name: /More/ }).click();
  await openView(page.getByRole("dialog", { name: "More views" }), "Someday");

  const input = page.getByLabel("Entry title");
  await input.fill("Someday first");
  await input.press("Enter");
  await expect(page.getByText("Someday first", { exact: true })).toBeVisible();
  await input.fill("Someday second");
  await input.press("Enter");
  await expect(page.getByText("Someday second", { exact: true })).toBeVisible();

  // Read the actual visible order (newest or oldest first) before acting.
  const rows = page.getByRole("list", { name: "Someday entries" }).getByRole("listitem");
  const firstText = (await rows.nth(0).textContent()) ?? "";
  const firstTitle = firstText.includes("Someday first") ? "Someday first" : "Someday second";
  const secondTitle = firstTitle === "Someday first" ? "Someday second" : "Someday first";

  await rows.nth(0).getByText(firstTitle, { exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Entry details" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Drop", exact: true }).click();
  await expect(sheet.getByLabel("Title")).toHaveValue(secondTitle);
  await expect(sheet.getByRole("heading", { level: 2, name: secondTitle })).toBeFocused();

  await sheet.getByRole("button", { name: "Mark done" }).click();
  await expect(sheet).toBeHidden();
});
