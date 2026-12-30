import { expect, test } from "@playwright/test";
import { chooseOption, seedEntries, signUpToToday } from "./helpers.ts";

test("someday and dropped bullets render as BuJo SVGs, dropped reopens, and old type icons are absent", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "lists", name: "Lists Owner" });
  await seedEntries(page, [
    { title: "Inbox event", type: "event" },
    { title: "Inbox note", type: "note" },
    { title: "Parked idea", status: "someday" },
    { title: "Let go task", status: "dropped" },
  ]);

  // The bullet says the type, so no separate icon (aria-label="Event" / "Note") inside the list views.
  for (const path of ["/inbox", "/waiting", "/someday", "/stale", "/all"]) {
    await page.goto(path);
    const list = page.getByRole("table").or(page.getByRole("list", { name: /entries$/i }));
    if ((await list.count()) > 0) {
      await expect(list.locator('[aria-label="Event"], [aria-label="Note"]')).toHaveCount(0);
    }
  }

  // Someday bullet renders as the hollow diamond SVG.
  await page.goto("/someday");
  const somedayRow = page.getByRole("row").filter({ hasText: "Parked idea" });
  await expect(
    somedayRow.getByRole("button", { name: "Mark Parked idea done" }).locator("svg path"),
  ).toHaveAttribute("d", "M10 4 16 10 10 16 4 10Z");

  // Dropped bullet renders as the slashed circle SVG in All and Entry details.
  await page.goto("/all");
  const droppedRow = page.getByRole("row").filter({ hasText: "Let go task" });
  const reopenBtn = droppedRow
    .locator("td")
    .nth(1)
    .getByRole("button", { name: "Reopen Let go task" });
  await expect(reopenBtn.locator("svg circle")).toHaveCount(1);
  await expect(reopenBtn.locator("svg path")).toHaveAttribute("d", "M6.2 13.8 13.8 6.2");

  await droppedRow.getByText("Let go task").click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail.locator("svg circle").first()).toHaveAttribute("r", "5.5");
  await detail.getByRole("button", { name: "Close entry details" }).click();

  // Clicking a Dropped bullet reopens it instead of marking it Done.
  await reopenBtn.click();
  await expect(droppedRow).toContainText("Open");
});

test("list views show loading skeleton, alert retry on error, load-more error recovery, and filtered empty clear", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "states", name: "States Owner" });
  await seedEntries(
    page,
    Array.from({ length: 52 }, (_, index) => ({
      title: `Item ${String(index + 1).padStart(2, "0")}`,
    })),
  );

  // Slow initial request shows role="status" loading skeleton.
  let releaseInitial!: () => void;
  const initialGate = new Promise<void>((resolve) => {
    releaseInitial = resolve;
  });
  let interceptMode: "delay" | "fail-initial" | "fail-more" | "pass" = "delay";

  await page.route("**/v1/entries?*", async (route) => {
    const url = route.request().url();
    if (!url.includes("view=all")) {
      await route.continue();
      return;
    }
    if (interceptMode === "delay") {
      await initialGate;
      await route.continue();
    } else if (interceptMode === "fail-initial") {
      await route.fulfill({ status: 500, json: { error: "Boom" } });
    } else if (interceptMode === "fail-more" && url.includes("cursor=")) {
      await route.fulfill({ status: 500, json: { error: "Page failed" } });
    } else {
      await route.continue();
    }
  });

  await page.goto("/all");
  await expect(page.getByRole("status").filter({ hasText: "Loading all entries" })).toBeVisible();
  interceptMode = "pass";
  releaseInitial();
  await expect(page.getByRole("table", { name: "All entries" })).toBeVisible();

  // Load-more failure preserves loaded rows and Retry succeeds.
  interceptMode = "fail-more";
  await page.getByRole("button", { name: "Load more" }).click();
  const pageAlert = page.getByRole("alert");
  await expect(pageAlert).toContainText("Could not load entries.", { timeout: 15_000 });
  await expect(page.getByRole("table", { name: "All entries" }).locator("tbody > tr")).toHaveCount(
    50,
  );
  interceptMode = "pass";
  await pageAlert.getByRole("button", { name: "Retry" }).press("Enter");
  await expect(page.getByRole("table", { name: "All entries" }).locator("tbody > tr")).toHaveCount(
    52,
  );
  // Focus stays below the rows, where Retry was.
  await expect(page.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("table", { name: "All entries" }).locator("tbody > tr").last().locator(":focus"),
  ).toHaveCount(1);

  // Initial load error shows Alert with Retry.
  interceptMode = "fail-initial";
  await page.goto("/all");
  await expect(page.getByRole("alert")).toContainText("Could not load entries.", {
    timeout: 15_000,
  });
  interceptMode = "pass";
  await page.getByRole("alert").getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("table", { name: "All entries" })).toBeVisible();
  await page.unroute("**/v1/entries?*");

  // Filtered empty state keeps a single Clear filters button.
  await page.getByLabel("Search entries").fill("no-such-entry-xyz");
  await expect(page.getByText("No entries match your filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("table", { name: "All entries" })).toBeVisible();
});

test("phone All collapses secondary filters behind a Filters toggle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "phone-all", name: "Phone Owner" });
  await seedEntries(page, [
    { title: "Phone task", type: "task" },
    { title: "Phone event", type: "event" },
  ]);

  await page.goto("/all");
  const toggle = page.getByRole("button", { name: /^Filters/ });
  await expect(toggle).toBeVisible();
  await expect(page.getByLabel("Filter by type")).toHaveCount(0);

  await toggle.click();
  await expect(page.getByLabel("Filter by type")).toBeVisible();
  await expect(page.getByLabel("Filter by area")).toBeVisible();
  await expect(page.getByLabel("Filter by tag")).toBeVisible();

  const typeFilter = page.getByLabel("Filter by type");
  await typeFilter.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(typeFilter).toBeFocused();

  await chooseOption(typeFilter, "Event");
  await expect(toggle).toHaveText("Filters (1)");
  await expect(page.getByText("Phone event")).toBeVisible();
  await expect(page.getByText("Phone task")).toHaveCount(0);
});

test("phone screens collapse filters behind Filters, counting Show Done & Dropped on Future Log", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "phone-toolbar", name: "Phone Toolbar" });

  for (const route of [
    "/today",
    "/inbox",
    "/waiting",
    "/someday",
    "/stale",
    "/all",
    "/future-log",
    "/calendar",
  ]) {
    await page.goto(route);
    await expect(page.getByRole("button", { name: /^Filters/ })).toBeVisible();
    await expect(page.getByLabel("Filter by area")).toHaveCount(0);
  }

  await page.goto("/future-log");
  const toggle = page.getByRole("button", { name: /^Filters/ });
  await toggle.click();
  await page.getByLabel("Show Done & Dropped").check();
  await expect(toggle).toHaveText("Filters (1)");
});

test("Clear filters on All empty state clears search and status and moves focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "clear-focus", name: "Clear Focus" });
  await seedEntries(page, [{ title: "Keep me" }]);

  await page.goto("/all");
  await page.getByLabel("Search entries").fill("no-such-entry-xyz");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByText("No entries match your filters.")).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByLabel("Search entries")).toHaveValue("");
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("Keep me")).toBeVisible();
  await expect(page.locator(":focus")).toHaveCount(1);
});
