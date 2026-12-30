import { addCalendarDays } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { chooseOption, localToday, seedEntries, signUpToToday } from "./helpers.ts";

function titlesIn(page: Page, tableName: string) {
  return page.getByRole("table", { name: tableName }).locator("[data-entry-trigger]");
}

/** Which texts of a row its actions lie on top of. */
async function coveredCells(
  page: Page,
  { title, texts }: Readonly<{ title: string; texts: readonly string[] }>,
): Promise<string[]> {
  const row = page.getByRole("row").filter({ hasText: title });
  const actions = await row
    .getByRole("button", { name: `Drop ${title}` })
    .locator("xpath=..")
    .boundingBox();
  const covered: string[] = [];
  for (const text of texts) {
    const box = await row.getByText(text, { exact: true }).filter({ visible: true }).boundingBox();
    if (actions === null || box === null) {
      throw new Error(`${text} is not on screen`);
    }
    if (
      actions.x < box.x + box.width &&
      box.x < actions.x + actions.width &&
      actions.y < box.y + box.height &&
      box.y < actions.y + actions.height
    ) {
      covered.push(text);
    }
  }
  return covered;
}

test("sorting covers a view longer than one page, survives a reload, and can be undone", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  const titles = Array.from(
    { length: 205 },
    (_, index) => `Entry ${String(index + 1).padStart(3, "0")}`,
  );
  await seedEntries(
    page,
    titles.map((title) => ({ title })),
  );
  await page.goto("/inbox");

  const rowTitles = titlesIn(page, "Inbox entries");
  const titleHeader = page.getByRole("columnheader", { name: "Title" });
  await expect(rowTitles).toHaveCount(200);
  await expect(rowTitles.first()).toHaveText("Entry 205");
  await expect(titleHeader).toHaveAttribute("aria-sort", "none");

  // Sortable headings always show a sort icon without hovering.
  const sortByTitle = titleHeader.getByRole("button", { name: "Title" });
  await expect(sortByTitle.locator("svg")).not.toHaveCSS("opacity", "0");
  await sortByTitle.focus();
  await page.keyboard.press("Enter");
  await expect(rowTitles).toHaveText(titles.slice(0, 200));
  await expect(titleHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(sortByTitle).toBeFocused();
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(rowTitles).toHaveText(titles);

  await sortByTitle.click();
  await expect(rowTitles).toHaveText(titles.toReversed().slice(0, 200));
  await expect(titleHeader).toHaveAttribute("aria-sort", "descending");
  await expect(page).toHaveURL(/\/inbox\?sort=title&direction=desc$/);

  await page.reload();
  await expect(titleHeader).toHaveAttribute("aria-sort", "descending");
  await expect(rowTitles.first()).toHaveText("Entry 205");

  await sortByTitle.click();
  await expect(rowTitles.first()).toHaveText("Entry 001");
  await page.getByRole("button", { name: "Default order" }).click();
  await expect(rowTitles.first()).toHaveText("Entry 205");
  await expect(titleHeader).toHaveAttribute("aria-sort", "none");
  await expect(page).toHaveURL(/\/inbox$/);
});

test("every sortable view offers its columns, and All keeps its own order", async ({ page }) => {
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  const today = localToday();
  await seedEntries(page, [
    { title: "Bravo", date: addCalendarDays(today, -9), deadline: addCalendarDays(today, 1) },
    { title: "Alpha", date: addCalendarDays(today, -8) },
    { title: "Old", date: addCalendarDays(today, -10) },
    { title: "Loose" },
  ]);
  await page.goto("/inbox");
  for (const name of ["Title", "Area", "Deadline"]) {
    await expect(page.getByRole("columnheader", { name })).toBeVisible();
  }
  await expect(page.getByRole("columnheader", { name: "Status" })).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Date" })).toHaveCount(0);

  await page.goto("/stale");

  const staleTitles = titlesIn(page, "Stale entries");
  for (const name of ["Title", "Area", "Date", "Deadline"]) {
    const header = page.getByRole("columnheader", { name });
    await header.getByRole("button", { name }).click();
    await expect(header).toHaveAttribute("aria-sort", "ascending");
  }
  await expect(page.getByRole("columnheader", { name: "Status" })).toHaveCount(0);
  await expect(staleTitles.first()).toHaveText("Bravo");
  await page.getByRole("button", { name: "Deadline", exact: true }).click();
  await expect(page).toHaveURL(/direction=desc/);
  await expect(staleTitles.first()).toHaveText("Bravo");

  const oldRow = page.locator("tbody").getByRole("row").filter({ hasText: "Old" });
  await expect(oldRow.getByText("Stale (10d)").filter({ visible: true })).toBeVisible();
  await expect(oldRow).toContainText("Stale, 10 days overdue");

  const bravoRow = page.getByRole("row").filter({ hasText: "Bravo" });
  await expect(bravoRow.locator("td").last().locator("svg")).toHaveCount(1);

  await page.goto("/all?sort=title&direction=asc");
  await expect(page.getByText("Recently updated first.")).toBeVisible();
  await expect(titlesIn(page, "All entries")).toHaveText(["Loose", "Old", "Alpha", "Bravo"]);
  for (const name of ["Title", "Status", "Area", "Date", "Deadline"]) {
    await expect(page.getByRole("columnheader", { name })).toBeVisible();
  }
  const deadlineHeader = page.getByRole("columnheader", { name: "Deadline" });
  await expect(deadlineHeader.getByRole("button")).toHaveCount(0);
});

test("filters live in the address, and invalid values fall back to defaults", async ({ page }) => {
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  await seedEntries(page, [{ title: "Report 2026" }, { title: "Milk" }]);

  await page.goto("/inbox?sort=bogus&direction=asc&areaId=nope&tagId=1");
  const inboxTitles = titlesIn(page, "Inbox entries");
  await expect(inboxTitles).toHaveText(["Milk", "Report 2026"]);
  await expect(page.getByRole("button", { name: "Default order" })).toHaveCount(0);

  await page.getByRole("button", { name: "Title", exact: true }).click();
  await chooseOption(page.getByLabel("Filter by area"), "Work");
  await expect(page.getByText("No entries match your filters.")).toBeVisible();
  await expect(page).toHaveURL(/sort=title&direction=asc&areaId=/);
  await page.reload();
  await expect(page.getByText("No entries match your filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(inboxTitles).toHaveText(["Milk", "Report 2026"]);
  await expect(page).toHaveURL(/\/inbox\?sort=title&direction=asc$/);

  await page.goto("/all?q=2026&status=bogus&type=bogus");
  const allTitles = titlesIn(page, "All entries");
  const search = page.getByLabel("Search entries");
  await expect(search).toHaveValue("2026");
  await expect(allTitles).toHaveText(["Report 2026"]);
  await search.fill("milk");
  await expect(allTitles).toHaveText(["Milk"]);
  await page.getByRole("button", { name: "Active", exact: true }).click();
  await expect(page).toHaveURL(/q=milk&status=active/);
  await page.reload();
  await expect(search).toHaveValue("milk");
  await expect(allTitles).toHaveText(["Milk"]);

  // The All link drops the filters, and the search box follows the address.
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "All" })
    .click();
  await expect(search).toHaveValue("");
  await expect(allTitles).toHaveText(["Milk", "Report 2026"]);
});

test("sorting behind open details keeps an unsaved edit", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  await seedEntries(page, [{ title: "First" }, { title: "Second" }]);
  await page.goto("/inbox");

  await page.getByText("First").click();
  const docked = page.getByRole("complementary", { name: "Entry details" });
  await docked.getByLabel("Title").fill("First, edited");
  await chooseOption(page.getByLabel("Sort entries"), "Title (A–Z)");
  await expect(titlesIn(page, "Inbox entries")).toHaveText(["First", "Second"]);
  await expect(docked.getByLabel("Title")).toHaveValue("First, edited");

  await page.getByText("Second").click();
  await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toBeVisible();
});

test("row actions appear on hover and on keyboard focus", async ({ page }) => {
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  await seedEntries(page, [
    { title: "Water plants", status: "waiting", deadline: `${localToday().slice(0, 4)}-12-01` },
  ]);

  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/waiting");
    const drop = page.getByRole("button", { name: "Drop Water plants" });
    const actions = drop.locator("xpath=../..");
    await expect(drop).toBeAttached();
    await page.mouse.move(0, 0);
    await expect(actions).toHaveCSS("opacity", "0");

    await page.getByRole("row").filter({ hasText: "Water plants" }).hover();
    await expect(actions).toHaveCSS("opacity", "1");
    if (width === 1280) {
      // Wide tables keep row actions inside the Area column only.
      expect(
        await coveredCells(page, {
          title: "Water plants",
          texts: ["Water plants", "Personal", "Dec 1"],
        }),
      ).toEqual([]);
    }
    await page.mouse.move(0, 0);
    await expect(actions).toHaveCSS("opacity", "0");

    // From the Title, one Tab reaches the quick date.
    await page.locator("[data-entry-trigger]").focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Re-date Water plants" })).toBeFocused();
    await expect(actions).toHaveCSS("opacity", "1");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("group", { name: "Date options" }).getByRole("button", { name: "Tomorrow" }),
    ).toBeVisible();
  }
  await page
    .getByRole("group", { name: "Date options" })
    .getByRole("button", { name: "Tomorrow" })
    .click();
  await expect(page.getByRole("status")).toContainText('Updated date for "Water plants"');
});

test("the date menu of a low row stays inside the window", async ({ page }) => {
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  await seedEntries(
    page,
    Array.from({ length: 24 }, (_, index) => ({ title: `Entry ${index + 1}` })),
  );

  for (const height of [900, 480]) {
    await page.setViewportSize({ width: 768, height });
    await page.goto("/inbox");
    const lowRow = page.getByRole("row").filter({ hasText: "Entry 1" }).last();
    await lowRow.scrollIntoViewIfNeeded();
    await lowRow.hover();
    await lowRow.getByRole("button", { name: /^Re-date/ }).click();
    const menu = page.getByRole("group", { name: "Date options" });
    await expect(menu).toBeInViewport({ ratio: 1 });
    const apply = menu.getByRole("button", { name: "Apply" });
    await apply.scrollIntoViewIfNeeded();
    // Allow subpixel rounding (0.25px) when scrolling inside a fractional-height anchor-positioned menu.
    await expect(apply).toBeInViewport({ ratio: 0.99 });
    await menu.getByRole("button", { name: "Today", exact: true }).scrollIntoViewIfNeeded();
    await expect(menu.getByRole("button", { name: "Today", exact: true })).toBeInViewport({
      ratio: 1,
    });
  }
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByRole("status")).toContainText("Updated date");
});

test.describe("touch screen", () => {
  test.use({ hasTouch: true });

  test("row actions always show at desktop widths", async ({ page }) => {
    await signUpToToday(page, { prefix: "table", name: "Table Owner" });
    await seedEntries(page, [
      { title: "Water plants", status: "waiting", deadline: `${localToday().slice(0, 4)}-12-01` },
      { title: "Buy milk", status: "waiting" },
    ]);

    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/waiting");
      const drop = page.getByRole("button", { name: "Drop Water plants" });
      await expect(drop.locator("xpath=../..")).toHaveCSS("opacity", "1");
      if (width === 1280) {
        expect(
          await coveredCells(page, {
            title: "Water plants",
            texts: ["Water plants", "Personal", "Dec 1"],
          }),
        ).toEqual([]);
      }

      const actionButtons = [
        page.getByRole("button", { name: "Re-date Water plants" }),
        page.getByRole("button", { name: "Reopen Water plants from Waiting" }),
        page.getByRole("button", { name: "Move Water plants to Someday" }),
        drop,
      ];
      const boxes = await Promise.all(
        actionButtons.map(async (button) => {
          const box = await button.boundingBox();
          if (box === null) {
            throw new Error("Expected row action button bounding box");
          }
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          return box;
        }),
      );
      for (let i = 0; i < boxes.length; i += 1) {
        const a = boxes[i];
        if (a === undefined) {
          continue;
        }
        for (let j = i + 1; j < boxes.length; j += 1) {
          const b = boxes[j];
          if (b === undefined) {
            continue;
          }
          const overlapsX = a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5;
          const overlapsY = a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5;
          expect(overlapsX && overlapsY).toBe(false);
        }
      }
    }
    await page.getByRole("button", { name: "Drop Water plants" }).tap();
    await expect(page.getByRole("status")).toContainText('"Water plants"');
    await expect(titlesIn(page, "Waiting entries")).toHaveText(["Buy milk"]);
  });
});

test("narrow tables show details under Title and a Sort select beside select-all", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  const deadline = `${localToday().slice(0, 4)}-12-01`;
  await seedEntries(page, [
    { title: "Alpha", deadline },
    { title: "Bravo", deadline },
  ]);

  // Tablet (768px): narrow table (< 896px container breakpoint).
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/inbox");

  await expect(page.getByRole("columnheader", { name: "Area" })).toBeHidden();
  await expect(page.getByRole("columnheader", { name: "Deadline" })).toBeHidden();

  const sortSelect = page.getByLabel("Sort entries");
  await expect(sortSelect).toBeVisible();
  await sortSelect.click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveText([
    "Default order",
    "Title (A–Z)",
    "Title (Z–A)",
    "Area (A–Z)",
    "Area (Z–A)",
    "Deadline (soonest)",
    "Deadline (latest)",
  ]);
  await page.keyboard.press("Escape");

  const alphaRow = page.getByRole("row").filter({ hasText: "Alpha" });
  await expect(alphaRow).toContainText("Deadline Dec 1");
  await expect(alphaRow).toContainText("Personal");

  await chooseOption(sortSelect, "Title (A–Z)");
  await expect(page).toHaveURL(/\/inbox\?sort=title&direction=asc$/);
  await expect(titlesIn(page, "Inbox entries")).toHaveText(["Alpha", "Bravo"]);

  await chooseOption(sortSelect, "Default order");
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(titlesIn(page, "Inbox entries")).toHaveText(["Bravo", "Alpha"]);

  // All stays unsortable in narrow tables too.
  await page.goto("/all");
  await expect(page.getByLabel("Sort entries")).toHaveCount(0);
  await expect(page.getByText("Recently updated first.")).toBeVisible();

  // Desktop (1280px) with Entry details docked: container drops below 896px.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/inbox");
  await expect(page.getByRole("columnheader", { name: "Area" })).toBeVisible();
  await expect(page.getByLabel("Sort entries")).toBeHidden();

  await page.getByText("Alpha").click();
  await expect(page.getByRole("complementary", { name: "Entry details" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Area" })).toBeHidden();
  await expect(page.getByLabel("Sort entries")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Alpha" })).toContainText("Deadline Dec 1");

  // Phones have no sorting controls.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/inbox");
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByLabel("Sort entries")).toHaveCount(0);
});

test("tablet layout shares a 24px inset across headings, controls, tables and Future Log", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await signUpToToday(page, { prefix: "table", name: "Table Owner" });
  await seedEntries(page, [{ title: "Inbox task" }]);

  await page.goto("/inbox");
  const headerInset = await page
    .getByRole("heading", { name: "Inbox" })
    .evaluate((el) => el.getBoundingClientRect().left);
  const mainLeft = await page.getByRole("main").evaluate((el) => el.getBoundingClientRect().left);
  const tableLeft = await page
    .getByRole("table", { name: "Inbox entries" })
    .evaluate((el) => (el.parentElement ?? el).getBoundingClientRect().left);
  expect(Math.round(headerInset - mainLeft)).toBe(24);
  expect(Math.round(tableLeft - mainLeft)).toBe(24);

  await page.goto("/future-log");
  const yearNavLeft = await page
    .getByRole("navigation", { name: "Jump to year" })
    .evaluate((el) => el.getBoundingClientRect().left);
  expect(Math.round(yearNavLeft - mainLeft)).toBe(24);
});
