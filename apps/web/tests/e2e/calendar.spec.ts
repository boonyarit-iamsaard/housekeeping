import { addCalendarDays, addCalendarMonths } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { localToday, signUpToToday } from "./helpers.ts";

const API_ORIGIN = process.env.VITE_API_ORIGIN ?? "http://localhost:5000";

interface SeedPayload {
  title: string;
  type?: "task" | "event" | "note";
  status?: "open" | "waiting" | "someday" | "done" | "dropped";
  date?: string | null;
  time?: string | null;
  deadline?: string | null;
  areaId?: string;
  tags?: string[];
}

async function seedEntries(page: Page, entries: readonly SeedPayload[]) {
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

test("desktop month shows Fixed vs Planned, placements, Any day, busy +N more, and opens details", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-desk", name: "Calendar Desktop" });

  // Use a fixed day in the middle of the current month so all days stay in the current month view.
  const today = localToday();
  const currentMonth = today.slice(0, 7);
  const pastMonth = addCalendarMonths(currentMonth, -1);
  const day10 = `${currentMonth}-10`;
  const day12 = `${currentMonth}-12`;
  const day15 = `${currentMonth}-15`;
  const day20 = `${currentMonth}-20`;
  const reservedDays = new Set([day10, day12, day15, day20]);
  let overdueDay = addCalendarDays(today, -3);
  while (reservedDays.has(overdueDay)) {
    overdueDay = addCalendarDays(overdueDay, -1);
  }

  await seedEntries(page, [
    // Open with separate Date and Deadline -> appears on both
    { title: "Renew passport", date: day10, deadline: day15 },
    // Waiting with same Date and Deadline -> appears once as Fixed on day12
    { title: "Contract review", status: "waiting", date: day12, deadline: day12 },
    // Done with Date and Deadline -> appears once crossed out on day10, NOT on day20
    { title: "Submit form", status: "done", date: day10, deadline: day20 },
    // Dropped with no Date, only Deadline -> appears once crossed out on day20
    { title: "Old conference", status: "dropped", date: null, deadline: day20 },
    // Note on day12
    { title: "Keypad code", type: "note", date: day12 },
    // Someday -> never appears
    { title: "Someday idea", status: "someday", date: day12 },
    // Overdue stays on its original day
    { title: "Overdue task", date: overdueDay },
    // Month-precision in current month and past month
    { title: "Month goal", date: currentMonth },
    { title: "Past unfinished month", date: pastMonth },
    // Busy day (day15 already has "Renew passport" deadline): add 4 more -> 5 total (+2 more)
    { title: "Morning standup", type: "event", date: day15, time: "09:00" },
    { title: "Dentist", type: "event", date: day15, time: "14:30" },
    { title: "Team offsite", type: "event", date: day15 },
    { title: "Buy groceries", date: day15 },
  ]);

  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Calendar" })
    .click();
  await expect(page).toHaveURL(/\/calendar/);

  // Weekday headers start with Mon
  const weekdayHeaders = page.locator("div.grid.grid-cols-7").first().locator("span");
  await expect(weekdayHeaders.first()).toHaveText(/Mon/i);

  // "Any day" in current month
  const anyDaySection = page.getByRole("region", { name: "Any day" }).first();
  await expect(anyDaySection.getByRole("button", { name: "Month goal" })).toBeVisible();

  // day10: Renew passport (Planned) and Submit form (Done, crossed out)
  const cell10 = page.locator(`[data-calendar-day="${day10}"]`);
  await expect(cell10.getByRole("button", { name: "Renew passport" })).toBeVisible();
  await expect(cell10.getByRole("button", { name: "Submit form" })).toBeVisible();

  // day12: Contract review once in Fixed (marked Deadline), Keypad code in Planned, Someday hidden
  const cell12 = page.locator(`[data-calendar-day="${day12}"]`);
  const fixed12 = cell12.getByRole("list", { name: `${day12} Fixed` });
  await expect(fixed12.getByRole("button", { name: /Deadline: Contract review/ })).toHaveCount(1);
  await expect(
    cell12
      .getByRole("list", { name: `${day12} Planned` })
      .getByRole("button", { name: "Keypad code" }),
  ).toBeVisible();
  await expect(cell12.getByText("Someday idea")).toHaveCount(0);

  // day20: Old conference (Dropped, no date -> on deadline), Submit form NOT on deadline
  const cell20 = page.locator(`[data-calendar-day="${day20}"]`);
  await expect(cell20.getByRole("button", { name: /Deadline: Old conference/ })).toBeVisible();
  await expect(cell20.getByText("Submit form")).toHaveCount(0);

  // Overdue task stays on its original day and does not move to today
  await expect(
    page.locator(`[data-calendar-day="${today}"]`).getByText("Overdue task"),
  ).toHaveCount(0);
  if (overdueDay.slice(0, 7) === currentMonth) {
    await expect(
      page
        .locator(`[data-calendar-day="${overdueDay}"]`)
        .getByRole("button", { name: "Overdue task" }),
    ).toBeVisible();
  }

  // Busy day15 shows "+2 more" and opens full day modal with Fixed (Deadline -> 09:00 -> 14:30 -> Event) and Planned
  const cell15 = page.locator(`[data-calendar-day="${day15}"]`);
  await cell15.getByRole("button", { name: "+2 more" }).click();
  const dayDialog = page.getByRole("dialog");
  await expect(dayDialog.getByRole("region", { name: "Fixed" }).getByRole("button")).toHaveText([
    /Deadline: Renew passport/,
    /09:00.*Morning standup/,
    /14:30.*Dentist/,
    /Team offsite/,
  ]);
  await expect(dayDialog.getByRole("region", { name: "Planned" }).getByRole("button")).toHaveText([
    /Buy groceries/,
  ]);

  // Selecting an entry from the modal closes it and opens Entry details
  await dayDialog.getByRole("button", { name: /Buy groceries/ }).click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail.getByLabel("Title")).toHaveValue("Buy groceries");
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  // Navigating to previous month shows past unfinished month entry in "Any day" and Today returns
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(
    page
      .getByRole("region", { name: "Any day" })
      .first()
      .getByRole("button", { name: "Past unfinished month" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Today" }).click();
  await expect(
    page
      .getByRole("region", { name: "Any day" })
      .first()
      .getByRole("button", { name: "Month goal" }),
  ).toBeVisible();
});

test("phone bottom bar, day list with Fixed/Planned and Any day, and opening details", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "cal-phone", name: "Calendar Phone" });

  const today = localToday();
  const month = today.slice(0, 7);
  const targetDay = `${month}-14`;

  await seedEntries(page, [
    { title: "Phone dentist", type: "event", date: targetDay, time: "10:30" },
    { title: "Phone errand", date: targetDay },
    { title: "Phone month item", date: month },
  ]);

  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(mobileNav.locator("a, button")).toHaveText([
    "Today",
    "Inbox",
    "Calendar",
    "Future Log",
    "More",
  ]);
  await mobileNav.getByRole("link", { name: "Calendar" }).click();
  await expect(page).toHaveURL(/\/calendar/);

  await page.locator(`[data-calendar-day="${targetDay}"] button`).first().click();
  const selectedDaySection = page.getByRole("region", { name: "Selected day" });
  await expect(
    selectedDaySection
      .getByRole("region", { name: "Fixed" })
      .getByRole("button", { name: /Phone dentist/ }),
  ).toBeVisible();
  await expect(
    selectedDaySection
      .getByRole("region", { name: "Planned" })
      .getByRole("button", { name: /Phone errand/ }),
  ).toBeVisible();
  await expect(
    selectedDaySection
      .getByRole("region", { name: "Any day" })
      .getByRole("button", { name: "Phone month item" }),
  ).toBeVisible();

  await selectedDaySection.getByRole("button", { name: /Phone errand/ }).click();
  await expect(page.getByRole("dialog", { name: "Entry details" }).getByLabel("Title")).toHaveValue(
    "Phone errand",
  );
});

test("calendar URL search params persist filters and invalid values fall back to defaults", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-url", name: "Calendar URL" });

  // Create a tag via an entry so we can filter by it
  const today = localToday();
  const month = today.slice(0, 7);
  await seedEntries(page, [
    { title: "Work tagged", date: `${month}-11`, tags: ["focus"] },
    { title: "Other task", date: `${month}-11` },
  ]);

  await page.goto(`/calendar?date=${month}-11`);
  await page.getByLabel("Filter by tag").selectOption({ label: "#focus" });
  await expect(page).toHaveURL(/tagId=/);
  await expect(page.getByRole("button", { name: "Work tagged" })).toBeVisible();
  await expect(page.getByText("Other task")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("button", { name: "Work tagged" })).toBeVisible();
  await expect(page.getByText("Other task")).toHaveCount(0);

  // Invalid search params fall back cleanly to defaults
  await page.goto("/calendar?date=not-a-date&areaId=bad&tagId=bad");
  await expect(page.getByRole("heading", { level: 1, name: "Calendar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Other task" })).toBeVisible();
});

test("calendar loads all pages and shows error with Retry when a page fails", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-page", name: "Calendar Paging" });

  const today = localToday();
  const day = `${today.slice(0, 7)}-16`;
  await seedEntries(page, [
    { title: "Paged one", date: day },
    { title: "Paged two", date: day },
    { title: "Paged three", date: day },
  ]);

  let failSecondPage = true;
  await page.route(/\/v1\/entries\?.*view=calendar/, async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("cursor") && failSecondPage) {
      await route.abort();
      return;
    }
    url.searchParams.set("limit", "2");
    await route.continue({ url: url.toString() });
  });

  await page.goto("/calendar");
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(page.locator(`[data-calendar-day="${day}"]`)).toHaveCount(0);

  failSecondPage = false;
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(alert).toHaveCount(0);
  await expect(
    page.locator(`[data-calendar-day="${day}"]`).getByRole("button", { name: "Paged one" }),
  ).toBeVisible();
  await expect(
    page.locator(`[data-calendar-day="${day}"]`).getByRole("button", { name: "Paged two" }),
  ).toBeVisible();
  await expect(
    page.locator(`[data-calendar-day="${day}"]`).getByRole("button", { name: "Paged three" }),
  ).toBeVisible();
});
