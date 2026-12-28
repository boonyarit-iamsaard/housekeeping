import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { seedEntries, signUpToToday } from "./helpers.ts";

// A Wednesday, so the strip crosses into May.
const NOW = new Date(2026, 3, 29, 10);
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };

function strip(page: Page) {
  return page.getByRole("navigation", { name: "Days and months" });
}

for (const [layout, viewport, monthCount] of [
  ["desktop", DESKTOP, 5],
  ["phone", PHONE, 3],
] as const) {
  test.describe(`on ${layout}`, () => {
    test.use({ viewport });

    test("the strip shows the next days and months, across the end of a month and a year", async ({
      page,
    }) => {
      await page.clock.setFixedTime(NOW);
      await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
      const current = strip(page).locator('[aria-current="date"]');
      await expect(current).toContainText("Wednesday, April 29, today");
      await expect(strip(page).getByRole("listitem")).toHaveCount(4 + monthCount);
      const links = strip(page).getByRole("link");
      await expect(links).toHaveCount(3 + monthCount);
      for (const [index, name] of [
        "Thursday, April 30 in Calendar",
        "Friday, May 1 in Calendar",
        "Saturday, May 2 in Calendar",
        "May 2026 in Future Log",
        "June 2026 in Future Log",
        "July 2026 in Future Log",
        ...(monthCount === 5 ? ["August 2026 in Future Log", "September 2026 in Future Log"] : []),
      ].entries()) {
        await expect(links.nth(index)).toHaveAccessibleName(name);
      }

      await page.clock.setFixedTime(new Date(2026, 11, 30, 10));
      await expect(current).toContainText("Wednesday, December 30, today");
      await expect(links.nth(1)).toHaveAccessibleName("Friday, January 1 in Calendar");
      await expect(links.nth(3)).toHaveAccessibleName("January 2027 in Future Log");
    });

    test("a day opens Calendar on that day", async ({ page }) => {
      await page.clock.setFixedTime(NOW);
      await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
      await seedEntries(page, [{ title: "Garden fair", type: "event", date: "2026-05-02" }]);
      await strip(page).getByRole("link", { name: "Saturday, May 2 in Calendar" }).click();
      await expect(page).toHaveURL(/\/calendar\?date=2026-05-02$/);
      await expect(page.getByRole("button", { name: /Garden fair/ })).toBeVisible();
    });

    test("a month opens Future Log scrolled to that month, also from the keyboard", async ({
      page,
    }) => {
      await page.clock.setFixedTime(NOW);
      await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
      // Enough Entries before and after July that it can only be on screen by scrolling.
      await seedEntries(
        page,
        ["2026-05", "2026-06", "2026-08"].flatMap((date) =>
          Array.from({ length: 12 }, (_, index) => ({ title: `Plan ${index}`, date })),
        ),
      );
      const link = strip(page).getByRole("link", { name: "July 2026 in Future Log" });

      await link.click();
      await expect(page).toHaveURL(/\/future-log\?month=2026-07$/);
      await expectNearTop(page);

      await expect(page.getByRole("heading", { name: "July 2026" })).toHaveAttribute(
        "aria-current",
        "true",
      );

      // The second time, its Entries are cached and there is nothing to wait for.
      await page.goBack();
      await link.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/future-log\?month=2026-07$/);
      await expectNearTop(page);

      await page.reload();
      await expectNearTop(page);

      // The keyboard goes on from the month.
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: "Add entry to July 2026" })).toBeFocused();
    });
  });
}

/** July's heading is just below the page header. */
async function expectNearTop(page: Page) {
  const heading = page.getByRole("heading", { name: "July 2026" });
  await expect(async () => {
    const box = await heading.boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual(56);
    expect(box?.y).toBeLessThan(120);
  }).toPass({ timeout: 5000 });
}

test("going back to Future Log keeps the place scrolled to, not the chosen month", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.clock.setFixedTime(NOW);
  await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
  await seedEntries(
    page,
    ["2026-05", "2026-08", "2026-10"].flatMap((date) =>
      Array.from({ length: 12 }, (_, index) => ({ title: `Plan ${index}`, date })),
    ),
  );
  await strip(page).getByRole("link", { name: "July 2026 in Future Log" }).click();
  await expectNearTop(page);
  const scrollY = () => page.evaluate(() => window.scrollY);
  const july = await scrollY();
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 300);
  await expect.poll(scrollY).toBe(july + 300);

  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(strip(page)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "July 2026" })).toBeAttached();
  // The router can record the position a few pixels before the wheel comes to rest.
  await expect.poll(async () => Math.abs((await scrollY()) - (july + 300))).toBeLessThan(20);
});

test("a missing, invalid or unlisted month opens Future Log at the top", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
  for (const search of ["", "?month=2026-13", "?month=soon", "?month=2026", "?month=2020-01"]) {
    await page.goto(`/future-log${search}`);
    await expect(page.getByRole("heading", { name: "July 2026" })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
});

test("on a tablet, Calendar brings the chosen day into sight", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  // A Thursday, so the strip ends on the last day of the week.
  await page.clock.setFixedTime(new Date(2026, 3, 30, 10));
  await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
  await strip(page).getByRole("link", { name: "Sunday, May 3 in Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Sunday, May 3" })).toBeInViewport({ ratio: 1 });
});

test("the strip moves to the new day past midnight", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 3, 30, 23, 58) });
  await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
  const current = strip(page).locator('[aria-current="date"]');
  await expect(current).toContainText("Thursday, April 30, today");
  await expect(strip(page).getByRole("link", { name: "May 2026 in Future Log" })).toBeVisible();

  await page.clock.fastForward("05:00");
  await expect(current).toContainText("Friday, May 1, today");
  await expect(strip(page).getByRole("link", { name: "May 2026 in Future Log" })).toHaveCount(0);
  await expect(strip(page).getByRole("link", { name: "June 2026 in Future Log" })).toBeVisible();
});

test("the strip fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signUpToToday(page, { prefix: "strip", name: "Strip Owner" });
  await expect(strip(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
