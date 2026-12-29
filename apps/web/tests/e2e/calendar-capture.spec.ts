import { devices, expect, test } from "@playwright/test";
import { seedEntries, shownDate, signUpToToday } from "./helpers.ts";

// A week that touches two months, far enough back that today never falls inside it.
const DATE = "2026-04-29";

test("desktop Week adds to a day and to each Any day list by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-add-week", name: "Calendar Add Week" });
  await page.goto(`/calendar?date=${DATE}`);

  const day = page.locator('[data-calendar-day="2026-05-02"]');
  const addToDay = day.getByRole("button", { name: /^Add to / });
  await addToDay.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: /^Add to Saturday/ });
  await expect(dialog.getByLabel("Entry title")).toBeFocused();
  await page.keyboard.type("Water plants");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(addToDay).toBeFocused();
  const added = page
    .getByRole("list", { name: "2026-05-02 Planned" })
    .getByRole("button", { name: "Water plants" });
  await expect(added).toBeVisible();

  for (const month of ["April 2026", "May 2026"]) {
    const list = page.getByRole("region", { name: `Any day in ${month}` });
    await list.getByRole("button", { name: `Add to any day in ${month}` }).press("Enter");
    await expect(page.getByLabel("Entry title")).toBeFocused();
    await page.keyboard.type(`Goal for ${month}`);
    await page.keyboard.press("Enter");
    await expect(
      list.getByRole("listitem").getByRole("button", { name: `Goal for ${month}` }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: `Goal for ${month}` })).toHaveCount(1);
  }

  // Everything but the Date is the normal capture default.
  await added.click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail.getByRole("button", { name: /^Date:/ })).toHaveText(shownDate("2026-05-02"));
  await expect(detail.getByRole("combobox", { name: "Type" })).toHaveValue("task");
  await expect(detail.getByRole("combobox", { name: "Status" })).toHaveValue("open");
  await expect(detail.getByRole("combobox", { name: "Area" }).locator("option:checked")).toHaveText(
    "Personal",
  );
});

test("desktop Month adds to a day and to Any day by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-add-month", name: "Calendar Add Month" });
  await page.goto(`/calendar?mode=month&date=${DATE}`);

  await page
    .locator('[data-calendar-day="2026-04-15"]')
    .getByRole("button", { name: /^Add to / })
    .press("Enter");
  await expect(page.getByLabel("Entry title")).toBeFocused();
  await page.keyboard.type("Book flights");
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("list", { name: "2026-04-15 Planned" })
      .getByRole("button", { name: "Book flights" }),
  ).toBeVisible();

  const anyDay = page.getByRole("region", { name: "Any day" });
  await anyDay.getByRole("button", { name: "Add to any day in April 2026" }).press("Enter");
  await page.keyboard.type("Read a book");
  await page.keyboard.press("Enter");
  await expect(anyDay.getByRole("button", { name: "Read a book" })).toBeVisible();
});

test("a failed save keeps the Title, and retrying adds the Entry once", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-add-retry", name: "Calendar Add Retry" });
  await page.goto(`/calendar?date=${DATE}`);

  // The worst case: the server saves the Entry, but its answer never arrives.
  let loseResponse = true;
  await page.route(/\/v1\/entries$/, async (route) => {
    if (route.request().method() === "POST" && loseResponse) {
      loseResponse = false;
      await route.fetch();
      await route.abort();
      return;
    }
    await route.continue();
  });

  const day = page.locator(`[data-calendar-day="${DATE}"]`);
  await day.getByRole("button", { name: /^Add to / }).click();
  const dialog = page.getByRole("dialog", { name: /^Add to / });
  await dialog.getByLabel("Entry title").fill("Call the bank");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  const alert = dialog.getByRole("alert");
  await expect(alert).toContainText("Could not save this entry. Please try again.");
  await expect(alert).not.toContainText("Failed to fetch");
  await expect(dialog.getByLabel("Entry title")).toHaveValue("Call the bank");

  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(day.getByRole("button", { name: "Call the bank" })).toBeVisible();
  await page.reload();
  await expect(day.getByRole("button", { name: "Call the bank" })).toHaveCount(1);
});

test("a filtered Calendar adds with its Area and Tag unless their chips are removed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-add-filter", name: "Calendar Add Filter" });
  await seedEntries(page, [{ title: "Tagged already", tags: ["focus"] }]);
  await page.goto(`/calendar?date=${DATE}`);
  await page.getByLabel("Filter by area").selectOption({ label: "Work" });
  await page.getByLabel("Filter by tag").selectOption({ label: "#focus" });

  const day = page.locator(`[data-calendar-day="${DATE}"]`);
  const dialog = page.getByRole("dialog", { name: /^Add to / });
  const detail = page.getByRole("complementary", { name: "Entry details" });
  const area = detail.getByRole("combobox", { name: "Area" }).locator("option:checked");

  await day.getByRole("button", { name: /^Add to / }).click();
  await expect(dialog.getByText("Work", { exact: true })).toBeVisible();
  await expect(dialog.getByText("#focus", { exact: true })).toBeVisible();
  await dialog.getByLabel("Entry title").fill("Write the brief");
  await dialog.getByLabel("Entry title").press("Enter");
  await expect(dialog).toBeHidden();
  await day.getByRole("button", { name: "Write the brief" }).click();
  await expect(area).toHaveText("Work");
  await expect(detail.getByRole("button", { name: "Remove tag focus" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  await day.getByRole("button", { name: /^Add to / }).click();
  await dialog.getByRole("button", { name: "Clear default area" }).click();
  await dialog.getByRole("button", { name: "Clear default tag" }).click();
  await dialog.getByLabel("Entry title").fill("Buy bread");
  await dialog.getByLabel("Entry title").press("Enter");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await day.getByRole("button", { name: "Buy bread" }).click();
  await expect(area).toHaveText("Personal");
  await expect(detail.getByRole("button", { name: /^Remove tag / })).toHaveCount(0);
});

test.describe("phone", () => {
  const { viewport, hasTouch, isMobile } = devices["Pixel 7"];
  test.use({ viewport, hasTouch, isMobile });

  test("adds to the selected day and to Any day by touch", async ({ page }) => {
    await signUpToToday(page, { prefix: "cal-add-phone", name: "Calendar Add Phone" });
    await page.goto(`/calendar?date=${DATE}`);

    await page.locator('[data-calendar-day="2026-04-14"]').getByRole("button").tap();
    const selectedDay = page.getByRole("region", { name: "Selected day" });
    await selectedDay.getByRole("button", { name: /^Add to Tuesday/ }).tap();
    const dialog = page.getByRole("dialog", { name: /^Add to / });
    await dialog.getByLabel("Entry title").fill("Buy stamps");
    await dialog.getByRole("button", { name: "Add", exact: true }).tap();
    await expect(dialog).toBeHidden();
    await expect(
      selectedDay
        .getByRole("region", { name: "Planned" })
        .getByRole("button", { name: "Buy stamps" }),
    ).toBeVisible();

    const anyDay = selectedDay.getByRole("region", { name: "Any day" });
    await anyDay.getByRole("button", { name: "Add to any day in April 2026" }).tap();
    await dialog.getByLabel("Entry title").fill("Sort photos");
    await dialog.getByRole("button", { name: "Add", exact: true }).tap();
    await expect(anyDay.getByRole("button", { name: "Sort photos" })).toBeVisible();
  });
});
