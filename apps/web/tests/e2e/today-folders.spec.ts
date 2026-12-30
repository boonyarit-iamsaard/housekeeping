import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import type { SeedPayload } from "./helpers.ts";
import { seedEntries, signUpToToday } from "./helpers.ts";

// A Wednesday, so the 7-day Deadline window ends on Wed 6 May.
const NOW = new Date(2026, 3, 29, 10);
const TODAY = "2026-04-29";
const YESTERDAY = "2026-04-28";

const MIXED_ENTRIES: readonly SeedPayload[] = [
  { title: "Fix hinge", date: "2026-04-20" },
  { title: "Send receipts", date: YESTERDAY, deadline: "2026-04-30" },
  { title: "Design review", type: "event", date: TODAY, time: "10:30" },
  { title: "Renew passport", deadline: "2026-05-06" },
  { title: "Draft memo", date: TODAY },
  { title: "Insurance refund", status: "waiting", date: "2026-04-20" },
  { title: "Pantry idea", type: "note", date: TODAY },
];

async function openToday(page: Page, entries: readonly SeedPayload[]) {
  await page.clock.setFixedTime(NOW);
  await signUpToToday(page, { prefix: "folders", name: "Folder Owner" });
  await seedEntries(page, entries);
  await page.goto("/today");
}

function folderTitles(page: Page, name: string) {
  return page.getByRole("list", { name, exact: true }).locator("[data-entry-trigger]");
}

function row(page: Page, title: string) {
  return page.getByRole("listitem").filter({ hasText: title });
}

test("Today sorts Entries into folders with counts, details and bullets", async ({ page }) => {
  await openToday(page, MIXED_ENTRIES);
  // An address saved before Today had folders can carry a sort.
  await page.goto("/today?sort=title&direction=desc");
  const headings = page.getByRole("heading", { level: 2 });

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(headings).toHaveText(["Overdue2", "Fixed2", "Planned3"]);
    await expect(folderTitles(page, "Overdue")).toHaveText(["Send receipts", "Fix hinge"]);
    await expect(folderTitles(page, "Fixed")).toHaveText(["Renew passport", "Design review"]);
    await expect(folderTitles(page, "Planned")).toHaveText([
      "Insurance refund",
      "Draft memo",
      "Pantry idea",
    ]);

    await expect(row(page, "Fix hinge")).toContainText("Stale (9d)");
    await expect(row(page, "Fix hinge")).toContainText("Stale, 9 days overdue");
    await expect(row(page, "Send receipts")).toContainText("1d overdue");
    await expect(row(page, "Send receipts")).toContainText("1 day overdue");
    await expect(row(page, "Send receipts")).toContainText("Deadline Thu 30");
    await expect(row(page, "Design review")).toContainText("10:30");
    await expect(row(page, "Renew passport")).toContainText("Deadline Wed 6");
    for (const [title, kind] of [
      ["Draft memo", "Task, Open"],
      ["Design review", "Event, Open"],
      ["Pantry idea", "Note, Open"],
      ["Insurance refund", "Task, Waiting"],
    ] as const) {
      await expect(row(page, title).locator("[data-entry-trigger]")).toHaveAccessibleDescription(
        kind,
      );
    }
  }
});

test("the open Entry is highlighted in its folder", async ({ page }) => {
  await openToday(page, MIXED_ENTRIES);
  const memo = page.getByRole("button", { name: "Draft memo", exact: true });
  const closedFill = await row(page, "Pantry idea").evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  await expect(memo).not.toHaveAttribute("aria-current");

  await memo.click();
  await page.mouse.move(0, 0);
  await expect(memo).toHaveAttribute("aria-current", "true");
  await expect(row(page, "Draft memo")).not.toHaveCSS("background-color", closedFill);
  await expect(row(page, "Pantry idea")).toHaveCSS("background-color", closedFill);
});

test("a bullet marks an Entry Done by touch and by keyboard, and Undo brings it back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openToday(page, MIXED_ENTRIES);
  const hinge = page.getByRole("button", { name: "Mark Fix hinge done" });
  const toast = page.getByRole("status");

  // Touch reaches the bullet 21px from its centre, and still opens no details.
  const box = await hinge.boundingBox();
  if (box === null) {
    throw new Error("The bullet is not on screen");
  }
  await page.mouse.click(box.x + box.width / 2 + 21, box.y + box.height / 2 + 21);
  await expect(toast).toContainText('Marked "Fix hinge" done');
  await expect(page).not.toHaveURL(/entry=/);
  await expect(folderTitles(page, "Overdue")).toHaveText(["Send receipts"]);
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(folderTitles(page, "Overdue")).toHaveText(["Send receipts", "Fix hinge"]);

  await page.keyboard.press("Tab");
  await hinge.focus();
  await expect(hinge).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Space");
  await expect(toast).toContainText('Marked "Fix hinge" done');

  // A closed Entry on another list shows the same bullet, which reopens it.
  await page.goto("/all?status=done");
  await page.getByRole("button", { name: "Reopen Fix hinge" }).click();
  await expect(toast).toContainText('Reopened "Fix hinge"');
});

test("one selection spans the folders for a bulk change", async ({ page }) => {
  await openToday(page, MIXED_ENTRIES);
  const bar = page.getByRole("group", { name: "Bulk actions" });
  const all = page.getByRole("checkbox", { name: "Select all loaded entries" });

  // A checkbox waits for the mouse or the keyboard, until a selection has started.
  const memoBox = page.getByRole("checkbox", { name: "Select Draft memo" });
  const memoLabel = page.locator("label").filter({ has: memoBox });
  await expect(bar).toHaveCount(0);
  await expect(memoLabel).toHaveCSS("opacity", "0");
  await memoBox.focus();
  await expect(memoLabel).toHaveCSS("opacity", "1");
  await page.getByLabel("Entry title").focus();
  await expect(memoLabel).toHaveCSS("opacity", "0");
  await row(page, "Draft memo").hover();
  await expect(memoLabel).toHaveCSS("opacity", "1");

  await page.getByRole("checkbox", { name: "Select Fix hinge" }).check();
  await expect(bar).toBeVisible();
  await expect(memoLabel).toHaveCSS("opacity", "1");
  await page.getByRole("checkbox", { name: "Select Renew passport" }).check();
  await memoBox.check();
  await expect(bar).toContainText("3 selected");
  await expect(all).toBeChecked({ indeterminate: true });

  await bar.getByRole("button", { name: "Waiting" }).click();
  const toast = page.getByRole("status");
  await expect(toast).toContainText("Moved 3 entries to Waiting");
  await expect(bar).toHaveCount(0);
  await expect(folderTitles(page, "Overdue")).toHaveText(["Send receipts"]);
  await expect(folderTitles(page, "Planned")).toHaveCount(4);
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(folderTitles(page, "Overdue")).toHaveText(["Send receipts", "Fix hinge"]);

  await page.getByRole("checkbox", { name: "Select Fix hinge" }).check();
  await all.check();
  await expect(bar).toContainText("7 selected");
});

test("Today never scrolls sideways, and row actions leave each row's detail readable", async ({
  page,
}) => {
  await openToday(page, MIXED_ENTRIES);
  for (const { width, docked } of [
    { width: 768, docked: false },
    { width: 1280, docked: false },
    { width: 1280, docked: true },
  ]) {
    await page.setViewportSize({ width, height: 900 });
    if (docked) {
      await page.getByRole("button", { name: "Draft memo", exact: true }).click();
      await expect(page.getByRole("complementary", { name: "Entry details" })).toBeVisible();
    }
    await expect(row(page, "Design review")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);

    for (const [title, detail] of [
      ["Design review", "10:30"],
      ["Pantry idea", "Note"],
    ] as const) {
      const drop = page.getByRole("button", { name: `Drop ${title}` });
      await drop.focus();
      const dropBox = await drop.boundingBox();
      const detailBox = await row(page, title).getByText(detail, { exact: true }).boundingBox();
      if (dropBox === null || detailBox === null) {
        throw new Error(`The actions or the detail of ${title} are not on screen`);
      }
      expect(dropBox.x + dropBox.width).toBeLessThanOrEqual(detailBox.x);
    }
  }
});

test("phones keep Today's filters behind a button that counts the active ones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openToday(page, MIXED_ENTRIES);
  const area = page.getByLabel("Filter by area");
  await expect(folderTitles(page, "Planned")).toHaveCount(3);
  await expect(area).toHaveCount(0);

  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await area.selectOption({ label: "Work" });
  await expect(page.getByText("No entries match your filters.")).toBeVisible();
  const toggle = page.getByRole("button", { name: "Filters (1)" });
  await toggle.click();
  await expect(area).toHaveCount(0);
  await toggle.click();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(folderTitles(page, "Planned")).toHaveCount(3);
});

test.describe("with a touch screen", () => {
  test.use({ hasTouch: true });

  test("checkboxes and row actions always show", async ({ page }) => {
    await openToday(page, MIXED_ENTRIES);
    await expect(
      page
        .locator("label")
        .filter({ has: page.getByRole("checkbox", { name: "Select Fix hinge" }) }),
    ).toHaveCSS("opacity", "1");
    await page.getByRole("button", { name: "Move Fix hinge to Someday" }).tap();
    await expect(page.getByRole("status")).toContainText('Moved "Fix hinge" to Someday');
  });
});

test("folders and the quick-add date move to the new day past midnight", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 3, 29, 23, 58) });
  await signUpToToday(page, { prefix: "folders", name: "Folder Owner" });
  await seedEntries(page, [
    { title: "Evening chore", date: TODAY },
    { title: "Early train", date: "2026-04-30", time: "06:00" },
  ]);
  await page.goto("/today");
  await expect(folderTitles(page, "Planned")).toHaveText(["Evening chore"]);
  const title = page.getByLabel("Entry title");
  await title.fill("Half typed");

  await page.clock.fastForward("05:00");
  await expect(row(page, "Evening chore")).toContainText("1d overdue");
  await expect(row(page, "Evening chore")).toContainText("1 day overdue");
  await expect(folderTitles(page, "Overdue")).toHaveText(["Evening chore"]);
  await expect(folderTitles(page, "Fixed")).toHaveText(["Early train"]);
  await expect(title).toHaveValue("Half typed");
  await title.press("Enter");
  await expect(folderTitles(page, "Planned")).toHaveText(["Half typed"]);
});

test("counts carry a plus sign until every Entry is loaded, and a failed page can be retried", async ({
  page,
}) => {
  let fail = false;
  await page.route(/\/v1\/entries\?.*view=today/, async (route) => {
    const url = new URL(route.request().url());
    if (fail) {
      await route.abort();
      return;
    }
    url.searchParams.set("limit", "4");
    await route.continue({ url: url.toString() });
  });
  await openToday(page, MIXED_ENTRIES);
  const headings = page.getByRole("heading", { level: 2 });
  await expect(headings.first()).toHaveText(/^\w+\d\+$/);
  await expect(page.locator("[data-entry-trigger]")).toHaveCount(4);

  fail = true;
  await page.getByRole("button", { name: "Load more" }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("[data-entry-trigger]")).toHaveCount(4);
  fail = false;
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(headings).toHaveText(["Overdue2", "Fixed2", "Planned3"]);
  await expect(alert).toHaveCount(0);
});

test("Today says when it is loading, could not load, and has nothing to show", async ({ page }) => {
  await openToday(page, []);
  await expect(page.getByText("Nothing planned for today.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(0);
  await page.getByLabel("Filter by area").selectOption({ label: "Work" });
  await expect(page.getByText("No entries match your filters.")).toBeVisible();

  const { promise: held, resolve: release } = Promise.withResolvers<undefined>();
  await page.route(/\/v1\/entries\?.*view=today/, async (route) => {
    await held;
    await route.abort();
  });
  await page.goto("/today");
  await expect(page.getByRole("status")).toHaveText("Loading today's entries");
  release(undefined);
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.getByText("Nothing planned for today.")).toHaveCount(0);

  await page.unroute(/\/v1\/entries\?.*view=today/);
  await alert.getByRole("button", { name: "Retry" }).press("Enter");
  await expect(page.getByText("Nothing planned for today.")).toBeVisible();
  await expect(page.locator(":focus")).toHaveCount(1);
});
