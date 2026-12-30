import { addCalendarDays, addCalendarMonths } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { chooseOption, localToday, pickDate, seedEntries, signUpToToday } from "./helpers.ts";

function row(page: Page, title: string) {
  return page.getByRole("row").filter({ hasText: title });
}

function selectBox(page: Page, title: string) {
  return page.getByRole("checkbox", { name: `Select ${title}`, exact: true });
}

function bulkActions(page: Page) {
  return page.getByRole("group", { name: "Bulk actions" });
}

test("a mixed-status bulk change works by keyboard, and one Undo restores each entry", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "bulk", name: "Bulk Owner" });
  const today = localToday();
  await seedEntries(page, [
    { title: "Call bank", date: today, time: "09:30" },
    { title: "Await parcel", status: "waiting" },
    { title: "Loose idea" },
    { title: "Leave alone" },
  ]);
  await page.goto("/all");

  const bar = bulkActions(page);
  await expect(bar).toHaveCount(0);
  for (const title of ["Call bank", "Await parcel", "Loose idea"]) {
    await selectBox(page, title).focus();
    await page.keyboard.press("Space");
  }
  await expect(bar).toBeVisible();
  await expect(bar.locator("[aria-live]")).toHaveText("3 selected");
  await expect(bar.getByRole("button")).toHaveText([
    "Done",
    "Waiting",
    "Someday",
    "Dropped",
    "Re-date",
    "",
  ]);

  await bar.getByRole("button", { name: "Done" }).focus();
  await page.keyboard.press("Enter");
  const toast = page.getByRole("status");
  await expect(toast).toContainText("Marked 3 entries done");
  for (const title of ["Call bank", "Await parcel", "Loose idea"]) {
    await expect(row(page, title).getByRole("cell", { name: "Done", exact: true })).toBeVisible();
    await expect(selectBox(page, title)).not.toBeChecked();
  }
  await expect(row(page, "Leave alone").getByText("Open", { exact: true })).toBeVisible();
  // Focus stays at the bar, so the next Tab is back in the table.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("checkbox", { name: "Select all loaded entries" })).toBeFocused();

  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(
    row(page, "Call bank").getByRole("cell", { name: "Open", exact: true }),
  ).toBeVisible();
  await expect(row(page, "Call bank").getByRole("cell", { name: /09:30/ })).toBeVisible();
  await expect(
    row(page, "Await parcel").getByRole("cell", { name: "Waiting", exact: true }),
  ).toBeVisible();
  await expect(
    row(page, "Loose idea").getByRole("cell", { name: "Open", exact: true }),
  ).toBeVisible();
  await expect(toast).toHaveCount(0);
});

test("the first selection does not move the rows on a narrow desktop", async ({ page }) => {
  await signUpToToday(page, { prefix: "bulk", name: "Bulk Owner" });
  await seedEntries(page, [{ title: "Call bank", date: localToday() }]);
  for (const path of ["/today", "/all"]) {
    await page.goto(path);
    for (const width of [768, 820]) {
      await page.setViewportSize({ width, height: 900 });
      const box = selectBox(page, "Call bank");
      await expect(box).toBeVisible();
      const before = await box.boundingBox();
      await box.check();
      await expect(bulkActions(page)).toContainText("1 selected");
      expect(await box.boundingBox(), `${path} at ${width}px`).toEqual(before);
      await box.uncheck();
    }
  }
});

test("a bulk Date change takes a day or a month, and Undo brings back Date and Time", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "bulk", name: "Bulk Owner" });
  const today = localToday();
  const nextMonth = addCalendarMonths(today.slice(0, 7), 1);
  await seedEntries(page, [
    { title: "Dentist", date: today, time: "09:30" },
    { title: "Report", date: addCalendarDays(today, -1) },
  ]);
  await page.goto("/today");
  const list = page.getByRole("group", { name: "Today entries" });
  const bar = bulkActions(page);
  const toast = page.getByRole("status");
  const setDate = bar.getByRole("button", { name: "Re-date selected entries" });

  await expect(bar).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Select Dentist" }).check();
  await page.getByRole("checkbox", { name: "Select all loaded entries" }).check();
  await expect(bar).toContainText("2 selected");
  await setDate.click();
  const dateOptions = bar.getByRole("group", { name: "Date options" });
  for (const label of ["Today", "Tomorrow", "Next week", "Next month"]) {
    await expect(dateOptions.getByRole("button", { name: label, exact: true })).toBeVisible();
  }
  await expect(bar.getByLabel("Custom time")).toHaveCount(0);
  await pickDate(bar.getByLabel("Custom date"), addCalendarDays(today, -1));
  await bar.getByRole("button", { name: "Apply" }).click();
  // The Report already had this Date; the Dentist moves and keeps its Time.
  await expect(toast).toContainText('Updated date for "Dentist"');
  await expect(list.getByText("1 day overdue")).toHaveCount(2);

  await page.getByRole("checkbox", { name: "Select Dentist" }).check();
  await page.getByRole("checkbox", { name: "Select all loaded entries" }).check();
  await setDate.click();
  await bar.getByRole("button", { name: "Month", exact: true }).click();
  await pickDate(bar.getByLabel("Custom month"), nextMonth);
  await bar.getByRole("button", { name: "Apply" }).click();
  await expect(toast).toContainText("Updated date for 2 entries");
  await expect(page.getByText("Nothing planned for today.")).toBeVisible();

  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(list.locator("[data-entry-trigger]")).toHaveCount(2);
  // The Time shows only on its day.
  await list.getByText("Dentist").click();
  await expect(
    page.getByRole("dialog", { name: "Entry details" }).getByLabel("Time", { exact: true }),
  ).toHaveValue("09:30");
});

test("a failed bulk change changes nothing, keeps the selection, and can be retried", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "bulk", name: "Bulk Owner" });
  await seedEntries(page, [{ title: "First" }, { title: "Second" }, { title: "Third" }]);
  await page.goto("/inbox");
  let fail = true;
  await page.route("**/v1/entries/batch", async (route) => {
    if (fail) {
      await route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        body: JSON.stringify({ status: 500, code: "internal-error", title: "Server unavailable" }),
      });
      return;
    }
    await route.continue();
  });

  await selectBox(page, "First").check();
  await selectBox(page, "Second").check();
  const bar = bulkActions(page);
  await bar.getByRole("button", { name: "Dropped" }).click();
  const alert = bar.getByRole("alert");
  await expect(alert).toContainText("Could not change the selected entries. Please try again.");
  await expect(alert).not.toContainText("Server unavailable");
  await expect(bar).toContainText("2 selected");
  await expect(selectBox(page, "First")).toBeChecked();
  await expect(selectBox(page, "Second")).toBeChecked();
  await expect(page.getByRole("status")).toHaveCount(0);

  fail = false;
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("status")).toContainText("Dropped 2 entries");
  await expect(page.locator("[data-entry-trigger]")).toHaveText(["Third"]);
  await expect(alert).toHaveCount(0);

  // The error goes with the selection it was about.
  fail = true;
  await selectBox(page, "Third").check();
  await bar.getByRole("button", { name: "Done" }).click();
  await expect(alert).toBeVisible();
  await page.getByRole("button", { name: "Title", exact: true }).click();
  await expect(selectBox(page, "Third")).not.toBeChecked();
  await expect(alert).toHaveCount(0);
});

test("a new filter, sort or view clears the selection, and phones and Future Log have none", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "bulk", name: "Bulk Owner" });
  await seedEntries(page, [{ title: "First" }, { title: "Second", date: localToday() }]);
  await page.goto("/inbox");
  const first = selectBox(page, "First");
  const nav = page.getByRole("navigation", { name: "Main navigation" });

  await first.check();
  await page.getByText("First", { exact: true }).click();
  await expect(page).toHaveURL(/entry=/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Entry details" })).toHaveCount(0);
  await expect(first).toBeChecked();

  await page
    .getByRole("table", { name: "Inbox entries" })
    .getByRole("button", { name: /^Title/ })
    .click();
  await expect(first).not.toBeChecked();
  await first.check();
  await chooseOption(page.getByLabel("Filter by area"), "Personal");
  await expect(first).not.toBeChecked();
  await first.check();
  await page.goBack();
  await expect(first).not.toBeChecked();
  await first.check();
  await nav.getByRole("link", { name: "All" }).click();
  await expect(first).not.toBeChecked();
  await first.check();
  await page.getByRole("button", { name: "Active", exact: true }).click();
  await expect(first).not.toBeChecked();

  for (const path of ["today", "waiting", "someday", "stale"]) {
    await page.goto(`/${path}`);
    await expect(page.getByRole("checkbox")).toHaveCount(path === "today" ? 1 : 0);
  }
  await page.goto("/future-log");
  await expect(page.getByText("Second", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /^Select/ })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/inbox");
  await expect(page.getByText("First", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
});

test("selection covers loaded rows only and stops at 500", async ({ page }) => {
  test.slow();
  await signUpToToday(page, { prefix: "bulk", name: "Bulk Owner" });
  await seedEntries(
    page,
    Array.from({ length: 502 }, (_, index) => ({ title: `Entry ${index + 1}` })),
  );
  await page.goto("/inbox");
  const all = page.getByRole("checkbox", { name: "Select all loaded entries" });
  const count = bulkActions(page).locator("[aria-live]");
  const rows = page.locator("[data-entry-trigger]");
  const loadMore = page.getByRole("button", { name: "Load more" });

  await all.click();
  await expect(count).toHaveText("200 selected");
  await loadMore.click();
  await expect(rows).toHaveCount(400);
  await expect(count).toHaveText("200 selected");
  await expect(all).toBeChecked({ indeterminate: true });
  await loadMore.click();
  await expect(rows).toHaveCount(502);

  await all.click();
  await expect(count).toHaveText("500 selected, the most you can change at once");
  await expect(selectBox(page, "Entry 1")).toBeDisabled();
  await selectBox(page, "Entry 502").uncheck();
  await expect(count).toHaveText("499 selected");
  await selectBox(page, "Entry 1").check();
  await bulkActions(page).getByRole("button", { name: "Someday" }).click();
  await expect(page.getByRole("status")).toContainText("Moved 500 entries to Someday", {
    timeout: 15_000,
  });
  await expect(rows).toHaveText(["Entry 502", "Entry 2"]);
});

test("the undo message stacks above the floating bulk bar and last rows scroll clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await signUpToToday(page, { prefix: "bulk-stack", name: "Bulk Stack Owner" });
  await seedEntries(
    page,
    Array.from({ length: 24 }, (_, index) => ({ title: `Row ${index + 1}` })),
  );
  await page.goto("/inbox");

  const bar = bulkActions(page);
  await expect(bar).toHaveCount(0);

  // Trigger an undo message, then select another row so both float at once.
  const firstRow = row(page, "Row 24");
  await firstRow.hover();
  await firstRow.getByRole("button", { name: "Mark Row 24 done" }).click();
  const toast = page.getByRole("status");
  await expect(toast).toContainText('Marked "Row 24" done');

  await selectBox(page, "Row 23").check();
  await expect(bar).toBeVisible();

  const barBox = await bar.boundingBox();
  const toastBox = await toast.boundingBox();
  if (barBox === null || toastBox === null) {
    throw new Error("Both floating bars should be visible");
  }
  expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(barBox.y);

  // The last row can be scrolled completely above the floating bar.
  const lastRow = page.getByRole("row").filter({ has: selectBox(page, "Row 1") });
  await lastRow.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const lastRowBox = await lastRow.boundingBox();
  const barBoxAfterScroll = await bar.boundingBox();
  if (lastRowBox === null || barBoxAfterScroll === null) {
    throw new Error("Last row and bulk bar should be visible");
  }
  expect(lastRowBox.y + lastRowBox.height).toBeLessThanOrEqual(barBoxAfterScroll.y);
});
