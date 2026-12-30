import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { seedEntries, signUpToToday } from "./helpers.ts";

test("row status and quick re-date changes can be undone", async ({ page }) => {
  await signUpToToday(page, { prefix: "undo-row", name: "Undo Row Owner" });

  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Water plants");
  await todayInput.press("Enter");
  await expect(page.getByText("Water plants")).toBeVisible();

  // Mark Done -> Undo restores entry to Today.
  const todayList = page.getByRole("group", { name: "Today entries" });
  const doneList = page.getByRole("list", { name: "Done today" });
  await page.getByRole("button", { name: "Mark Water plants done" }).click();
  await expect(doneList.getByText("Water plants")).toBeVisible();

  const statusToast = page.getByRole("status");
  await expect(statusToast).toContainText('Marked "Water plants" done');
  await statusToast.getByRole("button", { name: "Undo" }).click();
  await expect(doneList).toHaveCount(0);
  await expect(todayList.getByText("Water plants")).toBeVisible();
  await expect(statusToast).toHaveCount(0);

  // Quick re-date to Tomorrow -> Undo restores today's date.
  await page.getByRole("button", { name: "Re-date Water plants" }).click();
  await page
    .getByRole("group", { name: "Date options" })
    .getByRole("button", { name: "Tomorrow" })
    .click();
  await expect(todayList.getByText("Water plants")).toBeHidden();
  await expect(statusToast).toContainText('Updated date for "Water plants"');
  await statusToast.getByRole("button", { name: "Undo" }).click();
  await expect(todayList.getByText("Water plants")).toBeVisible();
});

test("saved form Undo restores only status/date/time, while non-status/date edits and delete offer no Undo", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "undo-form", name: "Undo Form Owner" });

  await page.getByLabel("Entry title").fill("Draft notes");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Draft notes")).toBeVisible();

  // Edit Title & Body, then click Waiting -> saves in one request; Undo restores Status only.
  await page.getByText("Draft notes").click();
  const drawer = page.getByRole("dialog", { name: "Entry details" });
  await drawer.getByLabel("Title").fill("Final notes");
  await drawer.getByLabel("Body").fill("Preserved body");
  await drawer.getByRole("button", { name: "Waiting", exact: true }).click();
  await expect(drawer).toHaveCount(0);
  const todayList = page.getByRole("group", { name: "Today entries" });
  await expect(todayList.getByText("Final notes")).toBeVisible();
  await expect(todayList.getByText("Waiting", { exact: true })).toBeVisible();

  const statusToast = page.getByRole("status");
  await expect(statusToast).toContainText('Moved "Final notes" to Waiting');
  await statusToast.getByRole("button", { name: "Undo" }).click();

  await expect(todayList.getByText("Final notes")).toBeVisible();
  await expect(todayList.getByText("Waiting", { exact: true })).toHaveCount(0);
  await todayList.getByText("Final notes").click();
  await expect(drawer.getByLabel("Title")).toHaveValue("Final notes");
  await expect(drawer.getByLabel("Body")).toHaveValue("Preserved body");
  await expect(drawer.getByText("Open", { exact: true })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Waiting", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  // Edit only Title -> no Undo toast appears.
  await drawer.getByLabel("Title").fill("Final notes v2");
  await drawer.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Final notes v2")).toBeVisible();
  await expect(statusToast).toHaveCount(0);

  // Delete -> no Undo toast appears.
  await page.getByText("Final notes v2").click();
  await drawer.getByRole("button", { name: "Delete" }).click();
  await drawer.getByRole("button", { name: "Confirm delete" }).click();
  await expect(drawer).toHaveCount(0);
  await expect(statusToast).toHaveCount(0);
});

test("only the latest change can be undone", async ({ page }) => {
  await signUpToToday(page, { prefix: "undo-latest", name: "Undo Latest Owner" });

  const todayInput = page.getByLabel("Entry title");
  for (const name of ["First task", "Second task"]) {
    await todayInput.fill(name);
    await todayInput.press("Enter");
    await expect(page.getByText(name)).toBeVisible();
  }

  await page.getByRole("button", { name: "Mark First task done" }).click();
  await page.getByRole("button", { name: "Mark Second task done" }).click();

  const statusToast = page.getByRole("status");
  await expect(statusToast).toContainText('Marked "Second task" done');
  await statusToast.getByRole("button", { name: "Undo" }).click();

  const doneList = page.getByRole("list", { name: "Done today" });
  await expect(doneList.getByRole("listitem")).toHaveText([/First task/]);
  await expect(page.getByRole("button", { name: "Mark Second task done" })).toBeVisible();
  await expect(statusToast).toHaveCount(0);
});

test("phone bottom sheet one-tap status change can be undone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "undo-phone", name: "Undo Phone Owner" });

  await page.getByLabel("Entry title").fill("Phone errand");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Phone errand")).toBeVisible();

  await page.getByText("Phone errand").click();
  const sheet = page.getByRole("dialog", { name: "Entry details" });
  await sheet.getByRole("button", { name: "Drop", exact: true }).click();
  await expect(sheet).toBeHidden();
  const todayList = page.getByRole("group", { name: "Today entries" });
  await expect(todayList.getByText("Phone errand")).toBeHidden();

  const statusToast = page.getByRole("status");
  await expect(statusToast).toContainText('Dropped "Phone errand"');
  await statusToast.getByRole("button", { name: "Undo" }).click();
  await expect(todayList.getByText("Phone errand")).toBeVisible();
});

test("failed Undo shows an error with Retry and works by keyboard", async ({ page }) => {
  await signUpToToday(page, { prefix: "undo-retry", name: "Undo Retry Owner" });

  await page.getByLabel("Entry title").fill("Retry task");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Retry task")).toBeVisible();

  let failOnce = true;
  await page.route("**/v1/entries/batch", async (route) => {
    if (failOnce) {
      failOnce = false;
      await route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        body: JSON.stringify({
          status: 500,
          code: "internal-error",
          title: "Server unavailable",
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.getByRole("button", { name: "Mark Retry task done" }).click();
  const statusToast = page.getByRole("status");
  const undoButton = statusToast.getByRole("button", { name: "Undo" });
  await undoButton.focus();
  await expect(undoButton).toBeFocused();
  await page.keyboard.press("Enter");

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Could not undo this change. Please try again.");
  await expect(alert).not.toContainText("Server unavailable");
  await expect(statusToast).toHaveCount(0);
  const retryButton = alert.getByRole("button", { name: "Retry" });
  await expect(retryButton).toBeVisible();
  await retryButton.click();

  await expect(page.getByRole("button", { name: "Mark Retry task done" })).toBeVisible();
  await expect(alert).toHaveCount(0);
  await expect(statusToast).toHaveCount(0);
});

const OVERLAY_VIEWPORTS = [
  { layout: "desktop", width: 1280, height: 900 },
  { layout: "tablet", width: 768, height: 900 },
  { layout: "phone", width: 390, height: 844 },
] as const;

/** Marks the first Inbox Entry done from its details, so review opens the second one. */
async function reviewFirstOfTwo(page: Page) {
  await seedEntries(page, [{ title: "Review alpha" }, { title: "Review beta" }]);
  await page.goto("/inbox");
  const titles = page.getByText(/^Review (alpha|beta)$/);
  await expect(titles).toHaveCount(2);
  const [first = "", second = ""] = await titles.allTextContents();

  await page.getByText(first, { exact: true }).click();
  const details = page.getByRole("dialog", { name: "Entry details" });
  await details.getByRole("button", { name: "Mark done" }).click();
  await expect(details.getByLabel("Title")).toHaveValue(second);
  return { details, first, second };
}

for (const { layout, width, height } of OVERLAY_VIEWPORTS) {
  test(`${layout} review can undo the previous entry without closing the details`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signUpToToday(page, { prefix: "undo-review", name: "Undo Review Owner" });
    const { details, first, second } = await reviewFirstOfTwo(page);

    const message = details.getByRole("status");
    await expect(message).toContainText(`Marked "${first}" done`);
    await expect(page.getByRole("status")).toHaveCount(1);
    await expect(details.locator('[aria-live="polite"]')).toHaveText(`Marked "${first}" done`);
    await expect(details.locator('[aria-live="assertive"]')).toHaveText("");

    // A trial click fails when something else would receive it.
    for (const name of ["Delete", "Cancel", "Save"]) {
      await details.getByRole("button", { name, exact: true }).click({ trial: true });
    }

    // A failed undo reached by keyboard offers Retry in the same place.
    await page.route("**/v1/entries/batch", (route) => route.abort(), { times: 1 });
    const undoButton = message.getByRole("button", { name: "Undo" });
    await expect(details.getByRole("heading", { level: 2, name: second })).toBeFocused();
    await expect(async () => {
      await page.keyboard.press("Tab");
      await expect(undoButton).toBeFocused({ timeout: 50 });
    }).toPass({ intervals: [0] });
    await page.keyboard.press("Enter");
    const alert = details.getByRole("alert");
    await expect(alert).toContainText("Could not undo this change. Please try again.");
    await expect(details.locator('[aria-live="assertive"]')).toHaveText(
      "Could not undo this change. Please try again.",
    );
    await expect(details.locator('[aria-live="polite"]')).toHaveText("");
    await expect(alert.getByRole("button", { name: "Retry" })).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(alert).toHaveCount(0);
    await expect(message).toHaveCount(0);
    await expect(details.getByLabel("Title")).toHaveValue(second);
    await details.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText(first, { exact: true })).toBeVisible();
  });

  test(`${layout} Undo keeps its remaining time on the page after details close`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signUpToToday(page, { prefix: "undo-close", name: "Undo Close Owner" });
    await page.clock.install();
    const { details, first } = await reviewFirstOfTwo(page);
    await expect(details.getByRole("status")).toBeVisible();

    // Escape, because the pointer on Cancel would rest on the moved message and pause its timer.
    await page.clock.runFor(4000);
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
    const message = page.getByRole("status");
    await expect(message).toContainText(`Marked "${first}" done`);
    await expect(message.getByRole("button", { name: "Undo" })).toBeInViewport();

    // 8 seconds in all: closing did not start them again.
    await page.clock.runFor(4500);
    await expect(message).toHaveCount(0, { timeout: 1000 });
  });
}

for (const { layout, width, height } of OVERLAY_VIEWPORTS) {
  test(`${layout} Undo does not move when the next entry finishes loading`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signUpToToday(page, { prefix: "undo-load", name: "Undo Load Owner" });
    await seedEntries(page, [{ title: "Load alpha" }, { title: "Load beta" }]);
    await page.goto("/inbox");
    await page
      .getByText(/^Load (alpha|beta)$/)
      .first()
      .click();
    const details = page.getByRole("dialog", { name: "Entry details" });
    await expect(details.getByLabel("Title")).toBeVisible();

    // Holds only the next Entry: saving also fetches the open one again.
    const openId = new URL(page.url()).searchParams.get("entry") ?? "";
    const loaded = Promise.withResolvers<void>();
    await page.route(/\/v1\/entries\/[\da-f-]{36}\?/, async (route) => {
      if (!route.request().url().includes(openId)) {
        await loaded.promise;
      }
      await route.continue();
    });
    await details.getByRole("button", { name: "Mark done" }).click();
    await expect(details.getByText("Loading entry…")).toBeVisible();
    const undoButton = details.getByRole("status").getByRole("button", { name: "Undo" });
    await undoButton.focus();
    await expect(undoButton).toBeFocused();
    const whileLoading = await undoButton.boundingBox();

    loaded.resolve();
    await expect(details.getByLabel("Title")).toBeVisible();
    await expect(undoButton).toBeFocused();
    expect(await undoButton.boundingBox()).toEqual(whileLoading);
  });
}

for (const { layout, width } of OVERLAY_VIEWPORTS) {
  test(`${layout} Undo leaves the entry actions where they were`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await signUpToToday(page, { prefix: "undo-drop", name: "Undo Drop Owner" });
    await seedEntries(page, [{ title: "Drop alpha" }, { title: "Drop beta" }]);
    await page.goto("/inbox");
    await page
      .getByText(/^Drop (alpha|beta)$/)
      .first()
      .click();
    const details = page.getByRole("dialog", { name: "Entry details" });
    const mark = details.getByRole("button", { name: "Mark done" });
    // A trial click waits for the sheet to finish sliding in.
    await mark.click({ trial: true });
    const title = await details.getByLabel("Title").inputValue();
    const actions = details.getByRole("group", { name: "Entry actions" });
    const before = await actions.boundingBox();

    await mark.click();
    await expect(details.getByLabel("Title")).not.toHaveValue(title);
    const message = details.getByRole("status");
    await expect(message).toContainText(`Marked "${title}" done`);
    expect(await actions.boundingBox()).toEqual(before);

    // Above the fields, so a second tap on Drop cannot land on Undo.
    const undo = await message.getByRole("button", { name: "Undo" }).boundingBox();
    const field = await details.getByLabel("Title").boundingBox();
    expect((undo?.y ?? 0) + (undo?.height ?? 0)).toBeLessThanOrEqual(field?.y ?? 0);
  });
}

test("a long title is cut short but the outcome still shows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "undo-long", name: "Undo Long Owner" });
  const title = "Renew the passport at the district office before the summer trip";
  await seedEntries(page, [{ title }, { title: "Short" }]);
  await page.goto("/inbox");
  await page.getByText(title, { exact: true }).click();
  const details = page.getByRole("dialog", { name: "Entry details" });
  await details.getByRole("button", { name: "Someday", exact: true }).click();

  const message = page.getByRole("status");
  await expect(message).toContainText(`Moved "${title}" to Someday`);
  const outcome = message.getByText("to Someday", { exact: true });
  await expect(outcome).toBeVisible();
  const box = await outcome.boundingBox();
  const undo = await message.getByRole("button", { name: "Undo" }).boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(undo?.x ?? 0);
});

test("Undo focused when details close still times out on the page", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await signUpToToday(page, { prefix: "undo-focus", name: "Undo Focus Owner" });
  await page.clock.install();
  const { details } = await reviewFirstOfTwo(page);

  await details.getByRole("status").getByRole("button", { name: "Undo" }).focus();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  const message = page.getByRole("status");
  await expect(message).toBeVisible();
  await page.clock.runFor(8500);
  await expect(message).toHaveCount(0, { timeout: 1000 });
});
