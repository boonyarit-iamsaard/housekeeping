import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import type { SeedPayload } from "./helpers.ts";
import { localToday, seedEntries, signUpToToday } from "./helpers.ts";

// The server stamps the time an Entry is closed, so these tests keep the real date.
const DONE_REQUEST = /\/v1\/entries\?.*closedFrom=/;

async function openToday(page: Page, entries: readonly SeedPayload[]) {
  await signUpToToday(page, { prefix: "done", name: "Done Owner" });
  await seedEntries(page, entries);
  await page.goto("/today");
}

function folderTitles(page: Page, name: string) {
  return page.getByRole("list", { name, exact: true }).locator("[data-entry-trigger]");
}

for (const [size, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test(`finishing, reopening and Undo move an Entry between folders on ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openToday(page, [
      { title: "Done early", status: "done", date: "2026-01-05" },
      { title: "Done undated", status: "done" },
      { title: "Let go", status: "dropped", date: localToday() },
      { title: "Water plants", date: localToday() },
    ]);
    const done = folderTitles(page, "Done today");
    const planned = folderTitles(page, "Planned");
    const headings = page.getByRole("heading", { level: 2 });
    const toast = page.getByRole("status");
    await expect(headings).toHaveText(["Planned1", "Done today2"]);
    await expect(done).toHaveText(["Done undated", "Done early"]);

    await page.getByRole("button", { name: "Mark Water plants done" }).click();
    await expect(done).toHaveText(["Water plants", "Done undated", "Done early"]);
    await expect(headings).toHaveText(["Done today3"]);
    await expect(page.getByText("Nothing planned for today.")).toHaveCount(0);

    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(planned).toHaveText(["Water plants"]);
    await expect(done).toHaveText(["Done undated", "Done early"]);

    await page.getByRole("button", { name: "Mark Water plants done" }).click();
    await expect(done).toHaveCount(3);
    await page.getByRole("button", { name: "Reopen Water plants" }).click();
    await expect(planned).toHaveText(["Water plants"]);
    await expect(done).toHaveCount(2);
  });
}

test("one selection covers Done today, and deleting an Entry takes it out", async ({ page }) => {
  await openToday(page, [
    { title: "Done first", status: "done" },
    { title: "Done second", status: "done" },
    { title: "Water plants", date: localToday() },
  ]);
  const done = folderTitles(page, "Done today");
  const toast = page.getByRole("status");
  const bar = page.getByRole("group", { name: "Bulk actions" });

  await page.getByRole("checkbox", { name: "Select Done first" }).check();
  await page.getByRole("checkbox", { name: "Select all loaded entries" }).check();
  await expect(bar).toContainText("3 selected");
  await page.getByRole("checkbox", { name: "Select Done second" }).uncheck();
  await bar.getByRole("button", { name: "Waiting" }).click();
  await expect(done).toHaveText(["Done second"]);
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(done).toHaveCount(2);

  await done.filter({ hasText: "Done second" }).click();
  const details = page.getByRole("complementary", { name: "Entry details" });
  await details.getByRole("button", { name: "Delete" }).click();
  await details.getByRole("button", { name: "Confirm delete" }).click();
  await expect(done).toHaveText(["Done first"]);
});

test("Done today follows the Area and Tag filters", async ({ page }) => {
  await openToday(page, [
    { title: "Done at home", status: "done", tags: ["garden"] },
    { title: "Done elsewhere", status: "done" },
  ]);
  const done = folderTitles(page, "Done today");
  await expect(done).toHaveCount(2);
  await page.getByLabel("Filter by tag").selectOption({ label: "#garden" });
  await expect(done).toHaveText(["Done at home"]);
  await page.getByLabel("Filter by area").selectOption({ label: "Work" });
  await expect(page.getByText("No entries match your filters.")).toBeVisible();
  await expect(done).toHaveCount(0);
});

test("Done today empties when the day changes", async ({ page }) => {
  await page.clock.install({ time: new Date() });
  await openToday(page, [{ title: "Done before midnight", status: "done" }]);
  await expect(folderTitles(page, "Done today")).toHaveText(["Done before midnight"]);
  await page.clock.fastForward("24:00:00");
  await expect(page.getByText("Nothing planned for today.")).toBeVisible();
  await expect(folderTitles(page, "Done today")).toHaveCount(0);
});

test("Done today counts with a plus sign until every Entry is loaded", async ({ page }) => {
  await page.route(DONE_REQUEST, async (route) => {
    const url = new URL(route.request().url());
    url.searchParams.set("limit", "2");
    await route.continue({ url: url.toString() });
  });
  await openToday(page, [
    { title: "Done one", status: "done" },
    { title: "Done two", status: "done" },
    { title: "Done three", status: "done" },
    { title: "Water plants", date: localToday() },
  ]);
  const headings = page.getByRole("heading", { level: 2 });
  await expect(headings).toHaveText(["Planned1", "Done today2+"]);
  await page.getByRole("button", { name: "Load more done entries" }).click();
  await expect(headings).toHaveText(["Planned1", "Done today3"]);
  await expect(folderTitles(page, "Done today")).toHaveText(["Done three", "Done two", "Done one"]);
});

test("the rest of Today works when Done today cannot load", async ({ page }) => {
  let fail = true;
  const retry = Promise.withResolvers<void>();
  await page.route(DONE_REQUEST, async (route) => {
    if (fail) {
      return route.abort();
    }
    await retry.promise;
    await route.continue();
  });
  await openToday(page, [
    { title: "Done already", status: "done" },
    { title: "Water plants", date: localToday() },
  ]);
  await expect(folderTitles(page, "Planned")).toHaveText(["Water plants"]);
  const loading = page.getByText("Loading what you finished today…");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Could not load what you finished today.");

  // Even with nothing else to show, Today does not claim to be empty.
  await page.getByRole("button", { name: "Mark Water plants done" }).click();
  await expect(folderTitles(page, "Planned")).toHaveCount(0);
  await expect(page.getByRole("status").getByRole("button", { name: "Undo" })).toBeVisible({
    timeout: 3000,
  });
  await expect(alert).toBeVisible();
  await expect(page.getByText("Nothing planned for today.")).toHaveCount(0);

  // Trying again says so, and keeps the keyboard's place.
  fail = false;
  await alert.getByRole("button", { name: "Retry" }).press("Enter");
  await expect(page.locator(":focus").filter({ has: loading })).toHaveCount(1);
  retry.resolve();
  const titles = folderTitles(page, "Done today");
  await expect(titles).toHaveText(["Water plants", "Done already"]);
  await expect(page.locator(":focus").filter({ has: titles })).toHaveCount(1);
  await expect(alert).toHaveCount(0);
});

test("Today does not claim to be empty while Done today refreshes", async ({ page }) => {
  await openToday(page, [{ title: "Water plants", date: localToday() }]);
  await expect(folderTitles(page, "Planned")).toHaveText(["Water plants"]);
  const refresh = Promise.withResolvers<void>();
  await page.route(DONE_REQUEST, async (route) => {
    await refresh.promise;
    await route.continue();
  });

  await page.getByRole("button", { name: "Mark Water plants done" }).click();
  await expect(folderTitles(page, "Planned")).toHaveCount(0);
  await expect(page.getByText("Nothing planned for today.")).toHaveCount(0, { timeout: 1 });
  refresh.resolve();
  await expect(folderTitles(page, "Done today")).toHaveText(["Water plants"]);
});
