import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { chooseDate, expectChosen, pickDate, seedEntries, signUpToToday } from "./helpers.ts";

function picker(page: Page) {
  return page.getByRole("dialog", { name: /^Choose a/ });
}

for (const { layout, width, role } of [
  { layout: "docked pane", width: 1280, role: "complementary" },
  { layout: "phone sheet", width: 390, role: "dialog" },
] as const) {
  test(`a day, a month, and a Deadline are picked and saved in the ${layout}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date(2026, 3, 29, 10));
    await signUpToToday(page, { prefix: "picker", name: "Picker Owner" });
    await seedEntries(page, [{ title: "Renew visa" }]);
    await page.goto("/inbox");
    const entry = page.getByText("Renew visa", { exact: true });
    const detail = page.getByRole(role, { name: "Entry details" });
    const date = detail.getByRole("button", { name: /^Date:/ });
    const deadline = detail.getByRole("button", { name: /^Deadline:/ });

    await entry.click();
    const precision = detail.getByRole("group", { name: "Date precision" });
    await expect(precision.getByRole("button", { name: "None (Inbox)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(precision.getByRole("button", { name: "Day", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await precision.getByRole("button", { name: "Day", exact: true }).click();
    await expect(precision.getByRole("button", { name: "Day", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(date).toHaveText("Apr 29, 2026");
    await date.click();
    await expect(picker(page)).toBeInViewport({ ratio: 1 });
    await expect(picker(page).locator("thead th").first()).toHaveText("Mo");
    await pickDate(picker(page), "2026-05-02");
    await expect(picker(page)).toBeHidden();
    await expect(date).toHaveText("May 2, 2026");

    // Pressing the chosen day again keeps it.
    await chooseDate(date, "2026-05-02");
    await expect(date).toHaveText("May 2, 2026");

    // The dropdowns reach a distant year.
    await expect(deadline).toHaveText("Choose a date");
    await chooseDate(deadline, "2036-02-29");
    await expect(deadline).toHaveText("Feb 29, 2036");

    // Nothing is stored until Save.
    await page.goto("/all");
    await entry.click();
    await expect(detail.getByRole("button", { name: "None (Inbox)" })).toBeVisible();
    await expect(date).toHaveCount(0);
    await detail.getByRole("button", { name: "Month", exact: true }).click();
    await expect(detail.getByRole("button", { name: "Month", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await chooseDate(date, "2027-11");
    await chooseDate(deadline, "2036-02-29");
    await detail.getByRole("button", { name: "Save" }).click();
    await expect(detail).toBeHidden();

    await entry.click();
    await expect(date).toHaveText("November 2027");
    await expect(deadline).toHaveText("Feb 29, 2036");
    await detail.getByRole("button", { name: "Clear", exact: true }).click();
    await detail.getByRole("button", { name: "Day", exact: true }).click();
    await chooseDate(date, "2026-05-02");
    await detail.getByRole("button", { name: "Save" }).click();
    await expect(detail).toBeHidden();

    await entry.click();
    await expect(date).toHaveText("May 2, 2026");
    await expect(deadline).toHaveText("Choose a date");
  });
}

for (const { width, role } of [
  { width: 1280, role: "complementary" },
  { width: 390, role: "dialog" },
] as const) {
  test(`Escape, an outside press, and the keyboard act on the picker alone at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date(2026, 3, 29, 10));
    await signUpToToday(page, { prefix: "picker-keys", name: "Picker Keys" });
    await seedEntries(page, [{ title: "Water plants", date: "2026-04-29" }]);
    await page.goto("/all");
    await page.getByText("Water plants", { exact: true }).click();
    const detail = page.getByRole(role, { name: "Entry details" });
    const date = detail.getByRole("button", { name: /^Date:/ });
    await detail.getByLabel("Title").fill("Water the plants");

    await date.focus();
    await page.keyboard.press("Enter");
    await expect(picker(page).locator('[data-day="2026-04-29"]').getByRole("button")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(picker(page)).toBeHidden();
    await expect(date).toBeFocused();
    await expect(detail.getByLabel("Title")).toHaveValue("Water the plants");

    await date.click();
    await expect(picker(page)).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(picker(page)).toBeHidden();
    await expect(detail.getByLabel("Title")).toHaveValue("Water the plants");

    await date.focus();
    await page.keyboard.press("Enter");
    await expect(picker(page).locator('[data-day="2026-04-29"]').getByRole("button")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(picker(page).locator('[data-day="2026-05-06"]').getByRole("button")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(date).toHaveText("May 6, 2026");
    await expect(date).toBeFocused();

    await detail.getByRole("button", { name: "Month", exact: true }).click();
    await date.focus();
    await page.keyboard.press("Enter");
    await expect(picker(page).getByRole("button", { name: "May 2026" })).toBeFocused();
    // Down moves a row of three months, and past December into the next year.
    for (let press = 0; press < 3; press += 1) {
      await page.keyboard.press("ArrowDown");
    }
    await expect(picker(page).getByRole("button", { name: "February 2027" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(date).toHaveText("March 2027");
    await expect(date).toBeFocused();
  });
}

test("the re-date menu saves presets at once and a picked day or month on Apply", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 3, 29, 10));
  await signUpToToday(page, { prefix: "picker-menu", name: "Picker Menu" });
  await seedEntries(page, [{ title: "Renew visa", date: "2026-04-29", time: "09:30" }]);
  await page.goto("/all");
  const row = page.getByRole("row").filter({ hasText: "Renew visa" });
  const reDate = row.getByRole("button", { name: "Re-date Renew visa" });
  const options = page.getByRole("group", { name: "Date options" });

  await row.hover();
  await reDate.click();
  await pickDate(options.getByLabel("Custom date"), "2026-05-02");
  // Picking only chooses; the menu waits for Apply.
  await expectChosen(options.getByLabel("Custom date"), "2026-05-02");
  await expect(row.getByRole("cell", { name: "Apr 29" })).toBeVisible();
  await options.getByRole("button", { name: "Apply" }).click();
  await expect(options).toBeHidden();
  await expect(row.getByRole("cell", { name: "May 2" })).toBeVisible();
  await expect(row.getByRole("cell", { name: "09:30" })).toBeVisible();

  await reDate.click();
  const precision = options.getByRole("group", { name: "Date precision" });
  await expect(precision.getByRole("button", { name: "Day", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await precision.getByRole("button", { name: "Month", exact: true }).click();
  await expect(precision.getByRole("button", { name: "Month", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await pickDate(options.getByLabel("Custom month"), "2027-11");
  await options.getByRole("button", { name: "Apply" }).click();
  await expect(row.getByRole("cell", { name: "Nov 2027" })).toBeVisible();

  await reDate.click();
  await options.getByRole("button", { name: "Tomorrow", exact: true }).click();
  await expect(options).toBeHidden();
  await expect(row.getByRole("cell", { name: "Apr 30" })).toBeVisible();
});

test("Calendar Month and Year dropdowns isolate Escape and outside clicks and leave zero native selects", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 3, 29, 10));
  await page.setViewportSize({ width: 1280, height: 844 });
  await signUpToToday(page, { prefix: "cal-select-iso", name: "Calendar Select" });
  await seedEntries(page, [{ title: "Book dentist", date: "2026-04-29" }]);

  // Verify zero native <select> elements across main views and Entry details + DatePicker.
  for (const route of ["/today", "/all", "/inbox", "/calendar", "/future-log"]) {
    await page.goto(route);
    await expect(page.locator("select")).toHaveCount(0);
  }

  await page.goto("/all");
  await expect(page.locator("select")).toHaveCount(0);

  // 1. Desktop DatePicker popover inside docked Entry details.
  await page.getByText("Book dentist", { exact: true }).click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByRole("button", { name: /^Date:/ }).click();
  const datePopover = picker(page);
  await expect(datePopover).toBeVisible();
  await expect(page.locator("select")).toHaveCount(0);

  const monthCombobox = datePopover.getByRole("combobox", { name: "Choose the Month" });
  const yearCombobox = datePopover.getByRole("combobox", { name: "Choose the Year" });
  await expect(monthCombobox).toBeVisible();
  await expect(yearCombobox).toBeVisible();

  await monthCombobox.click();
  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();
  await expect(listbox).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(listbox).toBeHidden();
  await expect(datePopover).toBeVisible();
  await expect(detail).toBeVisible();

  await yearCombobox.click();
  await expect(listbox).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(listbox).toBeHidden();
  await expect(datePopover).toBeVisible();
  await expect(detail).toBeVisible();

  // Close DatePicker and Entry details.
  await page.keyboard.press("Escape");
  await expect(datePopover).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  // 2. Desktop Re-date popover (QuickDatePopover).
  const row = page.getByRole("row").filter({ hasText: "Book dentist" });
  await row.hover();
  await row.getByRole("button", { name: "Re-date Book dentist" }).click();
  const options = page.getByRole("group", { name: "Date options" });
  await expect(options).toBeVisible();
  await expect(page.locator("select")).toHaveCount(0);

  await options.getByRole("combobox", { name: "Choose the Month" }).click();
  await expect(listbox).toBeVisible();
  await expect(listbox).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(listbox).toBeHidden();
  await expect(options).toBeVisible();

  await options.getByRole("combobox", { name: "Choose the Year" }).click();
  await expect(listbox).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(listbox).toBeHidden();
  await expect(options).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(options).toBeHidden();

  // 3. Phone Re-date bottom sheet (EntryRowActionsSheet).
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/today");
  await page.getByRole("button", { name: "More actions for Book dentist" }).click();
  const sheet = page.getByRole("dialog", { name: "Actions for Book dentist" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Re-date" }).click();
  await expect(sheet.getByRole("heading", { name: "Re-date Book dentist" })).toBeVisible();
  await expect(page.locator("select")).toHaveCount(0);

  await sheet.getByRole("combobox", { name: "Choose the Month" }).click();
  await expect(listbox).toBeVisible();
  await expect(listbox).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(listbox).toBeHidden();
  await expect(sheet).toBeVisible();

  await sheet.getByRole("combobox", { name: "Choose the Year" }).click();
  await expect(listbox).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(listbox).toBeHidden();
  await expect(sheet).toBeVisible();

  await pickDate(sheet.getByLabel("Custom date"), "2026-06-15");
  await sheet.getByRole("button", { name: "Apply" }).click();
  await expect(sheet).toBeHidden();
});
