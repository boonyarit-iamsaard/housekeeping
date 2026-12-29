import { expect, test } from "@playwright/test";
import { localToday, openView, seedEntries, signUpToToday } from "./helpers.ts";

test("detail layouts adapt across 1280px docked, 768px overlay, and 390px sheet while preserving unsaved edits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-layout", name: "Detail Layout Owner" });

  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Plan summer trip");
  await todayInput.press("Enter");
  await expect(page.getByText("Plan summer trip")).toBeVisible();

  await page.getByText("Plan summer trip").click();
  const docked = page.getByRole("complementary", { name: "Entry details" });
  await expect(docked).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Entry details" })).toHaveCount(0);

  await docked.getByLabel("Title").fill("Plan autumn trip");
  await docked.getByLabel("Body").fill("Check train times");

  // Resize to 768px overlay: edits survive and dialog opens.
  await page.setViewportSize({ width: 768, height: 900 });
  const overlay = page.getByRole("dialog", { name: "Entry details" });
  await expect(overlay).toBeVisible();
  await expect(docked).toHaveCount(0);
  await expect(overlay.getByLabel("Title")).toHaveValue("Plan autumn trip");
  await expect(overlay.getByLabel("Body")).toHaveValue("Check train times");

  // Resize to 390px bottom sheet: edits survive and full-size phone actions appear.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(overlay).toBeVisible();
  await expect(overlay.getByLabel("Title")).toHaveValue("Plan autumn trip");
  await expect(overlay.getByRole("group", { name: "Entry actions" })).toBeVisible();

  // Resize back to 1280px docked and save.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(docked).toBeVisible();
  await expect(docked.getByLabel("Title")).toHaveValue("Plan autumn trip");
  await docked.getByRole("button", { name: "Save" }).click();
  await expect(docked).toHaveCount(0);
  await expect(page.getByText("Plan autumn trip")).toBeVisible();
});

test("phone rows keep the bullet and open full-size details with actions beneath the fields", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "detail-phone", name: "Phone Owner" });

  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Call dentist");
  await todayInput.press("Enter");
  await expect(page.getByText("Call dentist")).toBeVisible();

  await expect(page.getByRole("button", { name: "Mark Call dentist done" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Re-date Call dentist" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Move Call dentist to Waiting" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Move Call dentist to Someday" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Drop Call dentist" })).toBeHidden();

  await page.getByText("Call dentist").click();
  const sheet = page.getByRole("dialog", { name: "Entry details" });
  await expect(sheet).toBeVisible();

  const dialogBox = await sheet.boundingBox();
  expect(dialogBox?.height).toBeGreaterThanOrEqual(840);

  const actions = sheet.getByRole("group", { name: "Entry actions" });
  await expect(actions.getByRole("button", { name: "Mark done" })).toBeVisible();
  await expect(actions.getByRole("button", { name: /^Re-date/ })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Waiting" })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Someday" })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Drop" })).toBeVisible();

  await actions.getByRole("button", { name: "Mark done" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Reopen Call dentist" })).toBeVisible();
});

for (const { label, width, height, role } of [
  { label: "desktop docked", width: 1280, height: 900, role: "complementary" },
  { label: "phone full-size", width: 390, height: 844, role: "dialog" },
] as const) {
  test(`entry details show fields and actions in order on ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signUpToToday(page, { prefix: "detail-order", name: "Order Owner" });
    await seedEntries(page, [{ title: "Review quarterly budget", date: localToday() }]);
    await page.goto("/today");

    await page.getByText("Review quarterly budget", { exact: true }).click();
    const detail = page.getByRole(role, { name: "Entry details" });
    await expect(detail).toBeVisible();

    const orderedLocators = [
      detail.getByLabel("Title"),
      detail.getByLabel("Body"),
      detail.getByText("Date", { exact: true }),
      detail.getByText("Deadline", { exact: true }),
      detail.getByText("Area", { exact: true }),
      detail.getByText("Tags", { exact: true }),
      detail.getByRole("button", { name: "Mark done" }),
      detail.getByRole("button", { name: /^Re-date/ }),
      detail.getByRole("button", { name: "Waiting", exact: true }),
      detail.getByRole("button", { name: "Someday", exact: true }),
      detail.getByRole("button", { name: "Drop", exact: true }),
      detail.getByRole("button", { name: "Delete" }).first(),
    ];

    const tops: number[] = [];
    for (const locator of orderedLocators) {
      const y = await locator.evaluate((el) => {
        let top = el.getBoundingClientRect().top;
        let parent = el.parentElement;
        while (parent !== null) {
          top += parent.scrollTop;
          parent = parent.parentElement;
        }
        return top;
      });
      tops.push(y);
    }

    // Strict top-to-bottom progression: Title < Body < Date < Deadline < Area < Tags < Mark done < Re-date/Waiting <= Someday/Drop < Delete
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);
    expect(tops[2]).toBeLessThan(tops[3]);
    expect(tops[3]).toBeLessThan(tops[4]);
    expect(tops[4]).toBeLessThan(tops[5]);
    expect(tops[5]).toBeLessThan(tops[6]);
    expect(tops[6]).toBeLessThan(tops[7]);
    expect(Math.abs(tops[7] - tops[8])).toBeLessThan(4);
    expect(tops[8]).toBeLessThan(tops[9]);
    expect(Math.abs(tops[9] - tops[10])).toBeLessThan(4);
    expect(tops[10]).toBeLessThan(tops[11]);
  });
}

for (const { label, width, height, role } of [
  { label: "desktop docked", width: 1280, height: 900, role: "complementary" },
  { label: "phone full-size", width: 390, height: 844, role: "dialog" },
] as const) {
  test(`entry details Re-date stays inside viewport and applies presets on ${label}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signUpToToday(page, { prefix: "detail-redate", name: "Redate Owner" });
    await seedEntries(page, [{ title: "Pay electricity bill", date: localToday() }]);
    await page.goto("/today");

    await page.getByText("Pay electricity bill", { exact: true }).click();
    const detail = page.getByRole(role, { name: "Entry details" });
    const reDate = detail.getByRole("button", { name: /^Re-date/ });
    await reDate.scrollIntoViewIfNeeded();
    await reDate.click();

    const options = page.getByRole("group", { name: "Date options" });
    await expect(options).toBeVisible();
    const box = await options.boundingBox();
    expect(box).not.toBeNull();
    if (box === null) {
      throw new Error("Expected Date options popover bounding box");
    }
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);

    await options.getByRole("menuitem", { name: "Tomorrow" }).click();
    await expect(detail).toHaveCount(0);
    await expect(page.getByRole("status")).toContainText('Updated date for "Pay electricity bill"');
  });
}

test("entry details shows an error alert on failed save while keeping unsaved edits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-error", name: "Error Owner" });
  await seedEntries(page, [{ title: "Submit forms", date: localToday() }]);
  await page.goto("/today");

  let failOnce = true;
  await page.route("**/v1/entries/*", async (route) => {
    if (route.request().method() === "PATCH" && failOnce) {
      failOnce = false;
      await route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        body: JSON.stringify({
          status: 500,
          code: "internal-error",
          title: "Server temporarily unavailable",
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.getByText("Submit forms", { exact: true }).click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByLabel("Title").fill("Submit tax forms");
  await detail.getByRole("button", { name: "Save" }).click();

  const alert = detail.getByRole("alert");
  await expect(alert).toContainText("Could not save your changes. Please try again.");
  await expect(alert).not.toContainText("Server temporarily unavailable");
  await expect(detail.getByLabel("Title")).toHaveValue("Submit tax forms");

  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toHaveCount(0);
  await expect(page.getByText("Submit tax forms", { exact: true })).toBeVisible();
});

test("open entry lives in the page address, survives refresh, loads off-list entries, and handles unknown ids", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-url", name: "URL Owner" });

  // Capture one entry in Today and one in Inbox via global capture.
  await page.getByLabel("Entry title").fill("Today task");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Today task")).toBeVisible();

  await page.getByRole("button", { name: "New entry" }).click();
  const capture = page.getByRole("dialog", { name: "Capture entry" });
  await capture.getByLabel("Entry title").fill("Inbox secret");
  await capture.getByLabel("Entry title").press("Enter");
  await expect(capture).toBeHidden();

  // Grab Inbox entry id by opening it in Inbox, then navigate back to Today with ?entry=<id>.
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "Inbox");
  await page.getByText("Inbox secret").click();
  await expect(page).toHaveURL(/\?entry=/);
  const inboxUrl = new URL(page.url());
  const inboxEntryId = inboxUrl.searchParams.get("entry");
  expect(inboxEntryId).toBeTruthy();

  await page.goto(`/today?entry=${inboxEntryId}`);
  const docked = page.getByRole("complementary", { name: "Entry details" });
  await expect(docked.getByLabel("Title")).toHaveValue("Inbox secret");

  // Refresh keeps it open.
  await page.reload();
  await expect(docked.getByLabel("Title")).toHaveValue("Inbox secret");

  // Unknown entry id shows a clear message.
  await page.goto("/today?entry=00000000-0000-0000-0000-000000000000");
  await expect(docked.getByText(/Entry not found/)).toBeVisible();
  await docked.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
});

test("unsaved edits guard switching, closing, Back, and navigation while clean closes without asking", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-dirty", name: "Dirty Owner" });

  const todayInput = page.getByLabel("Entry title");
  for (const name of ["Entry Alpha", "Entry Beta"]) {
    await todayInput.fill(name);
    await todayInput.press("Enter");
    await expect(page.getByText(name)).toBeVisible();
  }

  // Without edits, switching, Back, and closing do not ask.
  await page.getByText("Entry Alpha").click();
  const docked = page.getByRole("complementary", { name: "Entry details" });
  await expect(docked.getByLabel("Title")).toHaveValue("Entry Alpha");

  await page.getByText("Entry Beta").click();
  await expect(docked.getByLabel("Title")).toHaveValue("Entry Beta");
  await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toHaveCount(0);

  await page.goBack();
  await expect(docked.getByLabel("Title")).toHaveValue("Entry Alpha");
  await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toHaveCount(0);

  await docked.getByRole("button", { name: "Cancel" }).click();
  await expect(docked).toHaveCount(0);

  // With edits, closing, switching, Back, and navigation all ask first.
  await page.getByText("Entry Alpha").click();
  await docked.getByLabel("Title").fill("Entry Alpha edited");

  const confirm = page.getByRole("dialog", { name: "Unsaved changes" });

  // 1. Close button -> Keep editing preserves edits.
  await docked.getByRole("button", { name: "Close entry details" }).click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(confirm).toBeHidden();
  await expect(docked.getByLabel("Title")).toHaveValue("Entry Alpha edited");

  // 2. Switching to another entry -> Keep editing preserves edits.
  await page.getByText("Entry Beta").click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(docked.getByLabel("Title")).toHaveValue("Entry Alpha edited");

  // 3. Browser Back -> Keep editing preserves edits.
  await page.goBack();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(docked.getByLabel("Title")).toHaveValue("Entry Alpha edited");

  // 4. Navigating to another view -> Discard changes proceeds.
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await mainNav.getByRole("link", { name: /Inbox/ }).click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Discard changes" }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(docked).toHaveCount(0);
});

test("overlay focus moves in, returns to row on close, and Escape closes only the topmost layer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await signUpToToday(page, { prefix: "detail-focus", name: "Focus Owner" });

  await page.getByLabel("Entry title").fill("Focus target");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Focus target")).toBeVisible();

  const rowTrigger = page.getByRole("button", { name: /^Focus target/ });
  await rowTrigger.click();

  const overlay = page.getByRole("dialog", { name: "Entry details" });
  await expect(overlay).toBeVisible();
  await expect(overlay.getByRole("button", { name: "Close entry details" })).toBeFocused();

  // Dirty the form, press Escape -> opens Unsaved changes modal; Escape closes only the modal.
  await overlay.getByLabel("Title").fill("Focus target edited");
  await page.keyboard.press("Escape");
  const confirm = page.getByRole("dialog", { name: "Unsaved changes" });
  await expect(confirm).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(overlay).toBeVisible();
  await expect(overlay.getByLabel("Title")).toHaveValue("Focus target edited");

  // Discard changes closes the overlay and returns focus to the row trigger.
  await page.keyboard.press("Escape");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Discard changes" }).click();
  await expect(overlay).toBeHidden();
  await expect(rowTrigger).toBeFocused();
});

test("saving unsaved edits keeps a status changed from the row or in bulk, unless the form changed it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-status", name: "Status Owner" });
  await seedEntries(page, [{ title: "Call bank" }]);
  await page.goto("/all");
  const row = page.getByRole("row").filter({ hasText: "Call bank" });
  const docked = page.getByRole("complementary", { name: "Entry details" });
  const status = docked.getByLabel("Status", { exact: true });
  const save = docked.getByRole("button", { name: "Save" });

  // From the row.
  await page.getByText("Call bank").click();
  await docked.getByLabel("Title").fill("Call bank today");
  await row.getByRole("button", { name: "Mark Call bank done" }).click();
  await expect(status).toHaveValue("done");
  await expect(docked.getByLabel("Title")).toHaveValue("Call bank today");
  await save.click();
  await expect(docked).toHaveCount(0);
  await expect(row.getByText("Call bank today")).toBeVisible();
  await expect(row.getByRole("cell", { name: "Done", exact: true })).toBeVisible();

  // In bulk.
  await page.getByText("Call bank today").click();
  await docked.getByLabel("Title").fill("Call bank tomorrow");
  await row.getByRole("checkbox").check();
  await page
    .getByRole("group", { name: "Bulk actions" })
    .getByRole("button", { name: "Waiting" })
    .click();
  await expect(status).toHaveValue("waiting");
  await save.click();
  await expect(docked).toHaveCount(0);
  await expect(row.getByRole("cell", { name: "Waiting", exact: true })).toBeVisible();

  // A status picked in the form is the owner's own edit.
  await page.getByText("Call bank tomorrow").click();
  await status.selectOption("someday");
  await row.getByRole("button", { name: "Mark Call bank tomorrow done" }).click();
  await expect(row.getByRole("cell", { name: "Done", exact: true })).toBeVisible();
  await expect(status).toHaveValue("someday");
  await save.click();
  await expect(docked).toHaveCount(0);
  await expect(row.getByRole("cell", { name: "Someday", exact: true })).toBeVisible();
});

test("reopening details at once keeps focus in them", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-reopen", name: "Detail Reopen" });
  await seedEntries(page, [{ title: "Water plants", date: localToday() }]);
  await page.goto("/today");
  const row = page.getByRole("button", { name: "Water plants", exact: true });
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await row.click();
  await expect(detail.getByLabel("Title")).toBeVisible();

  // Closing returns focus to the row in the next frame; slow frames let the reopening come first.
  await page.evaluate(() => {
    window.requestAnimationFrame = (callback) =>
      window.setTimeout(() => callback(performance.now()), 500);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await detail.getByRole("button", { name: "Close entry details" }).click();
  await expect(detail).toHaveCount(0);
  await row.press("Enter");
  await detail.getByLabel("Title").focus();
  await page.waitForTimeout(700);
  await expect(detail.getByLabel("Title")).toBeFocused();
});

test("opening and closing details keeps the place in a long list", async ({ page }) => {
  await signUpToToday(page, { prefix: "detail-scroll", name: "Detail Scroll Owner" });
  await seedEntries(
    page,
    Array.from({ length: 50 }, (_, index) => ({ title: `Errand ${index + 1}` })),
  );
  const scrollY = () => page.evaluate(() => window.scrollY);

  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/inbox");
    const row = page.getByText("Errand 20", { exact: true });
    await row.scrollIntoViewIfNeeded();
    const start = await scrollY();
    expect(start).toBeGreaterThan(300);

    await row.click();
    const close = page.getByRole("button", { name: "Close entry details" });
    await expect(close).toBeVisible();
    expect(await scrollY()).toBe(start);

    await close.click();
    await expect(close).toHaveCount(0);
    await expect(row).toBeInViewport();

    await page.goBack();
    await expect(close).toBeVisible();
    await expect(row).toBeInViewport();
  }
});
