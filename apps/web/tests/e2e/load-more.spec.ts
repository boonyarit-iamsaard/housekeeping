import { addCalendarMonths } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { localToday, signUpToToday } from "./helpers.ts";

const API_ORIGIN = process.env.VITE_API_ORIGIN ?? "http://localhost:5000";

async function seedEntries(page: Page, entries: readonly { title: string; date?: string }[]) {
  await page.evaluate(
    async ({ apiOrigin, payloads }) => {
      for (const payload of payloads) {
        const res = await fetch(`${apiOrigin}/v1/entries`, {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw new Error(`Failed to seed ${payload.title}: ${res.status}`);
        }
      }
    },
    { apiOrigin: API_ORIGIN, payloads: entries },
  );
}

test("Inbox past its page size: badge shows the true total and Load more reaches every entry", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "load-more", name: "Load More Owner" });
  await seedEntries(
    page,
    Array.from({ length: 205 }, (_, index) => ({ title: `Backlog entry ${index + 1}` })),
  );

  await page.goto("/inbox");
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(mainNav.getByLabel("205 in Inbox")).toBeVisible();

  const rows = page.getByRole("list", { name: "Inbox entries" }).locator("> li");
  await expect(rows).toHaveCount(200);
  await expect(page.getByText("Backlog entry 1", { exact: true })).toHaveCount(0);

  const loadMore = page.getByRole("button", { name: "Load more" });
  await loadMore.click();
  await expect(rows).toHaveCount(205);
  await expect(page.getByText("Backlog entry 1", { exact: true })).toHaveCount(1);
  await expect(loadMore).toHaveCount(0);
});

test("Future Log merges a month split across pages, and survives a failed Load more", async ({
  page,
}) => {
  const currentMonth = localToday().slice(0, 7);
  const splitMonth = addCalendarMonths(currentMonth, 1);
  const laterMonth = addCalendarMonths(currentMonth, 30);

  await signUpToToday(page, { prefix: "load-more", name: "Load More Owner" });
  await seedEntries(page, [
    { title: "Split one", date: splitMonth },
    { title: "Split two", date: splitMonth },
    { title: "Split three", date: splitMonth },
    { title: "Far away", date: laterMonth },
  ]);

  // Shrink the page size instead of seeding more than 500 entries.
  let failNextPage = true;
  await page.route(/\/v1\/entries\?.*view=future-log/, async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("cursor") && failNextPage) {
      await route.abort();
      return;
    }
    url.searchParams.set("limit", "2");
    await route.continue({ url: url.toString() });
  });

  await page.goto("/future-log");
  const splitSection = page.locator(`section[data-month="${splitMonth}"]`);
  const note = page.getByText("More upcoming entries exist");
  const laterYear = page
    .getByRole("navigation", { name: "Jump to year" })
    .getByRole("button", { name: laterMonth.slice(0, 4) });
  await expect(splitSection.locator("ul > li")).toHaveCount(2);
  await expect(note).toBeVisible();
  await expect(laterYear).toHaveCount(0);

  // A failed page keeps the loaded timeline and leaves Load more available.
  const loadMore = page.getByRole("button", { name: "Load more" });
  const failedRequest = page.waitForEvent("requestfailed");
  await loadMore.click();
  await failedRequest;
  await expect(loadMore).toBeEnabled({ timeout: 15_000 });
  await expect(splitSection.locator("ul > li")).toHaveCount(2);

  failNextPage = false;
  await loadMore.click();
  await expect(splitSection).toHaveCount(1);
  await expect(splitSection.locator("ul > li")).toHaveText([
    /Split one/,
    /Split two/,
    /Split three/,
  ]);
  await expect(laterYear).toBeVisible();
  await expect(page.getByText("Far away")).toBeVisible();
  await expect(note).toHaveCount(0);
  await expect(loadMore).toHaveCount(0);
});
