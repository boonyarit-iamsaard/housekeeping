import { expect, test } from "@playwright/test";
import { openView, seedEntries, signUpToToday } from "./helpers.ts";

const API_ORIGIN = process.env.VITE_API_ORIGIN ?? "http://localhost:5000";

test("areas management: Personal protected, create/duplicate/rename, and delete reassignment", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "areas", name: "Areas Owner" });

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "Areas");

  // Personal is protected and exposes no rename or delete controls.
  const personalRow = page.getByRole("listitem").filter({ hasText: "Personal" });
  await expect(personalRow.getByText("Protected")).toBeVisible();
  await expect(personalRow.getByRole("button", { name: /Rename Personal/ })).toHaveCount(0);
  await expect(personalRow.getByRole("button", { name: /Delete Personal/ })).toHaveCount(0);

  // Create custom Area "Health".
  await page.getByLabel("New area name").fill("Health");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const healthRow = page.getByRole("listitem").filter({ hasText: "Health" });
  await expect(healthRow).toBeVisible();

  // Case-insensitive duplicate shows an error alert.
  await page.getByLabel("New area name").fill("health");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("already exists");

  // Rename "Health" to "Fitness".
  await healthRow.getByRole("button", { name: "Rename Health" }).click();
  const renameInput = page.getByLabel("Rename Health");
  await renameInput.fill("Fitness");
  await renameInput.press("Enter");
  await expect(page.getByRole("listitem").filter({ hasText: "Fitness" })).toBeVisible();

  // Capture two entries in Inbox and assign them to Fitness.
  await openView(mainNav, "Inbox");

  for (const title of ["Morning run", "Stretch routine"]) {
    await page.getByLabel("Entry title").fill(title);
    await page.getByLabel("Entry title").press("Enter");
    await expect(page.getByText(title)).toBeVisible();

    await page.getByText(title).click();
    const detail = page.getByRole("complementary", { name: "Entry details" });
    await detail.getByLabel("Area").selectOption({ label: "Fitness" });
    await detail.getByRole("button", { name: "Save" }).click();
    await expect(detail).toBeHidden();
  }

  // Delete Fitness and verify the reassigned entry count banner.
  await openView(mainNav, "Areas");
  const fitnessRow = page.getByRole("listitem").filter({ hasText: "Fitness" });
  await fitnessRow.getByRole("button", { name: "Delete Fitness" }).click();
  await fitnessRow.getByRole("button", { name: "Confirm delete" }).click();

  await expect(page.getByRole("status")).toContainText(
    'Deleted "Fitness". Reassigned 2 entries to Personal.',
  );
  await expect(page.getByRole("listitem").filter({ hasText: "Fitness" })).toHaveCount(0);

  // Back in Inbox, both entries now belong to Personal.
  await openView(mainNav, "Inbox");
  const runRow = page.getByRole("row").filter({ hasText: "Morning run" });
  const stretchRow = page.getByRole("row").filter({ hasText: "Stretch routine" });
  await expect(runRow).toContainText("Personal");
  await expect(stretchRow).toContainText("Personal");
});

test("areas keep the keyboard in place through add, rename, and delete", async ({ page }) => {
  await signUpToToday(page, { prefix: "areas-keyboard", name: "Areas Keyboard" });
  await openView(page.getByRole("navigation", { name: "Main navigation" }), "Areas");

  // Nothing to add yet.
  const newName = page.getByLabel("New area name");
  await expect(page.getByRole("button", { name: "Add", exact: true })).toBeDisabled();
  await newName.fill("Garden");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Garden", { exact: true })).toBeVisible();
  await expect(newName).toBeFocused();
  await expect(newName).toHaveValue("");

  // Escape leaves a rename without saving it.
  await page.getByRole("button", { name: "Rename Garden" }).press("Enter");
  await expect(page.getByRole("textbox", { name: "Rename Garden" })).toBeFocused();
  await page.keyboard.type("x");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Rename Garden" })).toBeFocused();
  await expect(page.getByText("Garden", { exact: true })).toBeVisible();

  // Saving a rename returns to the same row.
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Rename Garden" }).fill("Allotment");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Rename Allotment" })).toBeFocused();

  // Deleting asks first, with the safe answer in focus.
  await page.getByRole("button", { name: "Delete Allotment" }).press("Enter");
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expect(page.getByText("Entries will move to Personal.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Delete Allotment" })).toBeFocused();

  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Confirm delete" }).press("Enter");
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.getByRole("status")).toContainText('Deleted "Allotment".');
  await page.getByRole("button", { name: "Dismiss notice" }).press("Enter");
  await expect(newName).toBeFocused();
});

test("areas: Escape closes only the row in use", async ({ page }) => {
  await signUpToToday(page, { prefix: "areas-escape", name: "Areas Escape" });
  await openView(page.getByRole("navigation", { name: "Main navigation" }), "Areas");
  const newName = page.getByLabel("New area name");
  await newName.fill("Garden");
  await newName.press("Enter");

  await page.getByRole("button", { name: "Rename Garden" }).click();
  await page.getByRole("button", { name: "Delete Work" }).click();
  await page.getByRole("textbox", { name: "Rename Garden" }).press("Escape");
  await expect(page.getByRole("button", { name: "Rename Garden" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Confirm delete" })).toBeVisible();
});

test("areas: a slow save leaves the focus where the user moved it", async ({ page }) => {
  await signUpToToday(page, { prefix: "areas-slow", name: "Areas Slow" });
  await openView(page.getByRole("navigation", { name: "Main navigation" }), "Areas");
  let release = () => {};
  await page.route(`${API_ORIGIN}/v1/areas{,/*}`, async (route) => {
    if (route.request().method() !== "GET") {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    }
    await route.continue();
  });

  // Adding.
  const newName = page.getByLabel("New area name");
  await newName.fill("Garden");
  await newName.press("Enter");
  await expect(page.getByRole("button", { name: "Adding…" })).toBeVisible();
  await page.getByRole("button", { name: "Rename Work" }).click();
  const renameWork = page.getByRole("textbox", { name: "Rename Work" });
  release();
  await expect(page.getByText("Garden", { exact: true })).toBeVisible();
  await expect(newName).toHaveValue("");
  await expect(renameWork).toBeFocused();

  // Renaming.
  await renameWork.fill("Office");
  await renameWork.press("Enter");
  await expect(page.getByRole("button", { name: "Saving…" })).toBeVisible();
  await newName.focus();
  release();
  await expect(page.getByRole("button", { name: "Rename Office" })).toBeVisible();
  await expect(newName).toBeFocused();

  // Deleting.
  await page.getByRole("button", { name: "Delete Garden" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByRole("button", { name: "Deleting…" })).toBeVisible();
  await newName.focus();
  release();
  await expect(page.getByRole("status")).toContainText('Deleted "Garden".');
  await expect(newName).toBeFocused();
});

test("areas: tapping the notice away does not open the phone keyboard", async ({ page }) => {
  await signUpToToday(page, { prefix: "areas-notice", name: "Areas Notice" });
  await openView(page.getByRole("navigation", { name: "Main navigation" }), "Areas");
  await page.getByRole("button", { name: "Delete Work" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await page.getByRole("button", { name: "Dismiss notice" }).click();
  await expect(page.getByText('Deleted "Work".')).toBeHidden();
  await expect(page.getByLabel("New area name")).not.toBeFocused();
});

test("a failed areas load offers Retry", async ({ page }) => {
  await signUpToToday(page, { prefix: "areas-error", name: "Areas Error" });
  let failing = true;
  await page.route(`${API_ORIGIN}/v1/areas`, async (route) => {
    await (failing ? route.fulfill({ status: 500, json: {} }) : route.continue());
  });
  await page.goto("/areas");

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Could not load areas.", { timeout: 15_000 });
  failing = false;
  await alert.getByRole("button", { name: "Retry" }).press("Enter");
  await expect(page.getByRole("listitem").filter({ hasText: "Personal" })).toBeVisible();
  await expect(alert).toHaveCount(0);

  // Focus stays where Retry was, and the keyboard goes on from there.
  await expect(page.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Rename Work" })).toBeFocused();

  // A 500 on create shows a plain message without server text and keeps the name.
  await page.route(`${API_ORIGIN}/v1/areas`, async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        body: JSON.stringify({
          status: 500,
          code: "internal-error",
          title: "Request failed with status 500",
        }),
      });
      return;
    }
    await route.continue();
  });
  await page.getByLabel("New area name").fill("Hobbies");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(alert).toContainText("Could not add this area. Please try again.");
  await expect(alert).not.toContainText("Request failed with status 500");
  await expect(page.getByLabel("New area name")).toHaveValue("Hobbies");
});

test("inline tag creation, autocomplete, and in-view area/tag filters", async ({ page }) => {
  await signUpToToday(page, { prefix: "tags", name: "Tags Owner" });

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "Inbox");

  await page.getByPlaceholder("Capture a fleeting thought…").fill("Buy groceries");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Buy groceries")).toBeVisible();

  await page.getByLabel("Entry title").fill("Send quarterly report");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Send quarterly report")).toBeVisible();

  // Create inline tag "errands" on first entry.
  await page.getByText("Buy groceries").click();
  let detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByLabel("Add tag").fill("errands");
  await detail.getByLabel("Add tag").press("Enter");
  await expect(detail.getByRole("button", { name: "Remove tag errands" })).toBeVisible();
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: "Buy groceries" })).toContainText(
    "#errands",
  );

  // Assign second entry to Work, reuse "errands" via autocomplete, and add new tag "urgent".
  await page.getByText("Send quarterly report").click();
  detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByLabel("Area").selectOption({ label: "Work" });
  await detail.getByLabel("Add tag").click();
  await detail.getByRole("option", { name: "#errands" }).click();
  await detail.getByLabel("Add tag").fill("urgent");
  await detail.getByLabel("Add tag").press("Enter");
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  const reportRow = page.getByRole("row").filter({ hasText: "Send quarterly report" });
  await expect(reportRow).toContainText("#errands");
  await expect(reportRow).toContainText("#urgent");

  // Filter Inbox by Area = Work.
  await page.getByLabel("Filter by area").selectOption({ label: "Work" });
  await expect(page.getByText("Send quarterly report")).toBeVisible();
  await expect(page.getByText("Buy groceries")).toHaveCount(0);

  // Clear filters and filter by Tag = #urgent.
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Filter by tag").selectOption({ label: "#urgent" });
  await expect(page.getByText("Send quarterly report")).toBeVisible();
  await expect(page.getByText("Buy groceries")).toHaveCount(0);

  // Filter to zero matches shows filter-aware empty copy instead of "Inbox is empty."
  await page.getByLabel("Filter by area").selectOption({ label: "Personal" });
  await expect(page.getByText("No entries match your filters.")).toBeVisible();
  await expect(page.getByText("Inbox is empty.")).toHaveCount(0);

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("Buy groceries")).toBeVisible();
});

test("list capture follows the filter, keeps the Title, and renews its key when the Entry changes", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "list-capture", name: "List Capture Owner" });
  await seedEntries(page, [{ title: "Tagged already", tags: ["errands"] }]);
  await page.goto("/inbox");
  const title = page.getByLabel("Entry title");
  const clearPersonal = page.getByRole("button", { name: "Don't add to Personal" });
  const clearWork = page.getByRole("button", { name: "Don't add to Work" });
  const clearTag = page.getByRole("button", { name: "Don't add to #errands" });
  const areaFilter = page.getByLabel("Filter by area");

  const keys: (string | undefined)[] = [];
  await page.route(/\/v1\/entries$/, async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length <= 2) {
      await route.abort();
      return;
    }
    await route.continue();
  });

  await title.fill("Collect parcel");
  await expect(page.getByText("Adds to Inbox", { exact: true })).toBeVisible();
  await expect(clearPersonal).toHaveCount(0);
  await areaFilter.selectOption({ label: "Personal" });
  await page.getByLabel("Filter by tag").selectOption({ label: "#errands" });
  await expect(page.getByText("Adds to", { exact: true })).toBeVisible();
  await expect(clearTag).toBeVisible();
  await clearPersonal.click();
  await expect(clearPersonal).toHaveCount(0);

  for (const attempts of [1, 2]) {
    await title.press("Enter");
    await expect.poll(() => keys.length).toBe(attempts);
    await expect(page.locator("form .text-destructive")).toBeVisible();
  }
  expect(keys[1]).toBe(keys[0]);

  // A new filter brings back a removed chip and changes what is sent.
  await areaFilter.selectOption({ label: "Work" });
  await expect(clearWork).toBeVisible();
  await expect(title).toHaveValue("Collect parcel");
  await title.press("Enter");
  const row = page.getByRole("row").filter({ hasText: "Collect parcel" });
  await expect(row).toContainText("Work");
  await expect(row).toContainText("#errands");
  expect(keys).toHaveLength(3);
  expect(keys[2]).not.toBe(keys[0]);

  // Chips removed for one Entry return for the next.
  await clearTag.click();
  await title.fill("Untagged");
  await title.press("Enter");
  await expect(title).toHaveValue("");
  await expect(clearTag).toBeVisible();

  // The global dialog captures to Inbox with the screen's active Area and Tag filters.
  await page.getByRole("button", { name: "New entry" }).click();
  const dialog = page.getByRole("dialog", { name: "Add to Inbox" });
  await expect(dialog.getByText("Adds to", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Don't add to Work" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Don't add to #errands" })).toBeVisible();
});

test("list capture ignores a filter whose Area or Tag no longer exists", async ({ page }) => {
  await signUpToToday(page, { prefix: "gone-filter", name: "Gone Filter Owner" });
  const goneId = "00000000-0000-4000-8000-000000000000";
  await page.goto(`/inbox?areaId=${goneId}&tagId=${goneId}`);
  await expect(
    page.getByLabel("Filter by area").getByRole("option", { name: "Work" }),
  ).toBeAttached();
  await expect(page.getByRole("button", { name: /^Don't add to / })).toHaveCount(0);

  await page.getByLabel("Entry title").fill("Plain entry");
  const request = page.waitForRequest(
    (candidate) => candidate.method() === "POST" && candidate.url().endsWith("/v1/entries"),
  );
  await page.getByLabel("Entry title").press("Enter");
  expect((await request).postDataJSON()).toEqual({
    title: "Plain entry",
    date: null,
    status: "open",
  });
});

test("all view: search, status presets, type/area/tag filters, no inline quick-add, and cursor pagination", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "all-view", name: "All View Owner" });

  // Seed entries via the real API using the signed-in browser session cookie.
  await page.evaluate(async (apiOrigin) => {
    const areasRes = await fetch(`${apiOrigin}/v1/areas`, { credentials: "include" });
    const areasData: unknown = await areasRes.json();
    const items =
      typeof areasData === "object" &&
      areasData !== null &&
      "items" in areasData &&
      Array.isArray(areasData.items)
        ? areasData.items
        : [];
    const workArea = items.find(
      (item): item is { id: string; name: string } =>
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        typeof item.id === "string" &&
        "name" in item &&
        item.name === "Work",
    );
    if (!workArea) {
      throw new Error("Work area not found");
    }

    // Seed 52 bulk entries first so the 3 special entries sit at the top of page 1 (updated_at DESC).
    for (let i = 1; i <= 52; i += 1) {
      const res = await fetch(`${apiOrigin}/v1/entries`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: `Archive entry ${String(i).padStart(2, "0")}`,
          status: "open",
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to seed entry ${i}: ${res.status}`);
      }
    }

    const specials = [
      {
        title: "Annual tax filing",
        body: "Review W2 receipt",
        type: "task",
        status: "open",
        areaId: workArea.id,
        tags: ["finance"],
      },
      {
        title: "Team summit",
        body: "Keynote rehearsal",
        type: "event",
        status: "done",
        areaId: workArea.id,
        tags: ["team"],
      },
      {
        title: "Old architecture idea",
        body: "Contains word zephyr",
        type: "note",
        status: "dropped",
        tags: ["archive"],
      },
    ];

    for (const payload of specials) {
      const res = await fetch(`${apiOrigin}/v1/entries`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(`Failed to seed entry: ${res.status}`);
      }
    }
  }, API_ORIGIN);

  // Reload so TanStack Query fetches the tags/areas created by raw seed fetches above.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "All");

  // All view omits inline quick-add.
  await expect(page.getByLabel("Entry title")).toHaveCount(0);

  // First page loads 50 entries with all 3 special entries at the top, and offers "Load more" for the remaining 5.
  const allTable = page.getByRole("table", { name: "All entries" });
  await expect(allTable.locator("tbody > tr")).toHaveCount(50);
  await expect(allTable).toContainText("Annual tax filing");
  await expect(allTable).toContainText("Team summit");
  await expect(allTable).toContainText("Old architecture idea");
  const loadMore = page.getByRole("button", { name: "Load more" });
  await expect(loadMore).toBeVisible();
  await loadMore.click();
  await expect(allTable.locator("tbody > tr")).toHaveCount(55);
  await expect(loadMore).toHaveCount(0);

  // Search matches Body text ("zephyr").
  await page.getByLabel("Search entries").fill("zephyr");
  await expect(allTable.locator("tbody > tr")).toHaveCount(1);
  await expect(allTable).toContainText("Old architecture idea");

  // Search matches Title text ("Annual tax").
  await page.getByLabel("Search entries").fill("Annual tax");
  await expect(allTable.locator("tbody > tr")).toHaveCount(1);
  await expect(allTable).toContainText("Annual tax filing");

  await page.getByRole("button", { name: "Clear search" }).click();

  // Status presets: Done, Dropped, Active.
  const statusGroup = page.getByRole("group", { name: "Status filter" });
  await expect(statusGroup.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await statusGroup.getByRole("button", { name: "Done" }).click();
  await expect(statusGroup.getByRole("button", { name: "Done" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(statusGroup.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(allTable.locator("tbody > tr")).toHaveCount(1);
  await expect(allTable).toContainText("Team summit");

  await statusGroup.getByRole("button", { name: "Dropped" }).click();
  await expect(allTable.locator("tbody > tr")).toHaveCount(1);
  await expect(allTable).toContainText("Old architecture idea");

  await statusGroup.getByRole("button", { name: "Active" }).click();
  await expect(allTable.locator("tbody > tr")).toHaveCount(50);
  await expect(allTable).toContainText("Annual tax filing");
  await expect(allTable).not.toContainText("Team summit");
  await expect(allTable).not.toContainText("Old architecture idea");

  // Switching back to the All status preset restores Done and Dropped entries on page 1.
  await statusGroup.getByRole("button", { name: "All", exact: true }).click();
  await expect(allTable).toContainText("Team summit");
  await expect(allTable).toContainText("Old architecture idea");

  // Check Type + Area + Tag filtering.
  await page.getByLabel("Filter by type").selectOption("event");
  await expect(allTable.locator("tbody > tr")).toHaveCount(1);
  await expect(allTable).toContainText("Team summit");

  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Filter by area").selectOption({ label: "Work" });
  await expect(allTable.locator("tbody > tr")).toHaveCount(2);

  await page.getByLabel("Filter by tag").selectOption({ label: "#finance" });
  await expect(allTable.locator("tbody > tr")).toHaveCount(1);
  await expect(allTable).toContainText("Annual tax filing");
});

test.describe("touch screen", () => {
  test.use({ hasTouch: true });

  test("capture chip remove buttons have 44px non-overlapping hit areas", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signUpToToday(page, { prefix: "chip-touch", name: "Chip Touch" });
    await seedEntries(page, [{ title: "Tagged item", tags: ["errands"] }]);
    await page.goto("/inbox");

    await page.getByRole("button", { name: /^Filters/ }).click();
    await page.getByLabel("Filter by area").selectOption({ label: "Work" });
    await page.getByLabel("Filter by tag").selectOption({ label: "#errands" });

    const clearArea = page.getByRole("button", { name: "Don't add to Work" });
    const clearTag = page.getByRole("button", { name: "Don't add to #errands" });
    await expect(clearArea).toBeVisible();
    await expect(clearTag).toBeVisible();

    const areaBox = await clearArea.boundingBox();
    const tagBox = await clearTag.boundingBox();
    if (areaBox === null || tagBox === null) {
      throw new Error("Expected chip remove button bounding boxes");
    }
    expect(areaBox.width).toBeGreaterThanOrEqual(44);
    expect(areaBox.height).toBeGreaterThanOrEqual(44);
    expect(tagBox.width).toBeGreaterThanOrEqual(44);
    expect(tagBox.height).toBeGreaterThanOrEqual(44);

    const overlaps =
      areaBox.x < tagBox.x + tagBox.width &&
      tagBox.x < areaBox.x + areaBox.width &&
      areaBox.y < tagBox.y + tagBox.height &&
      tagBox.y < areaBox.y + areaBox.height;
    expect(overlaps).toBe(false);
  });
});
