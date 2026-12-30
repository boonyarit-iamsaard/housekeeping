import { addCalendarDays, addCalendarMonths } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  chooseOption,
  localToday,
  openView,
  seedEntries,
  shownDate,
  signUpToToday,
} from "./helpers.ts";

function calendarDay(page: Page, date: string) {
  return page.locator(`[data-calendar-day="${date}"]`);
}

function plannedList(page: Page, date: string) {
  return page.getByRole("list", { name: `${date} Planned` });
}

function entryCard(page: Page, name: string | RegExp) {
  return page.getByRole("button", { name, exact: true });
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

  await openView(page.getByRole("navigation", { name: "Main navigation" }), "Calendar");
  await page.getByRole("button", { name: "Month", exact: true }).click();

  // Weekday headers start with Mon
  const weekdayHeaders = page.locator("div.grid.grid-cols-7").first().locator("span");
  await expect(weekdayHeaders.first()).toHaveText(/Mon/i);

  // "Any day" in current month is a real heading
  const anyDaySection = page.getByRole("region", { name: "Any day" }).first();
  await expect(anyDaySection.getByRole("heading", { name: "Any day" })).toBeVisible();
  await expect(anyDaySection.getByRole("button", { name: "Month goal" })).toBeVisible();

  // Desktop month grid has no dead day-number buttons (only Add, entries, and +N more)
  const dayButtons = page.locator("[data-calendar-day] button[aria-pressed]");
  await expect(dayButtons).toHaveCount(0);

  // Entry titles use weight 500
  await expect(
    page.locator(`[data-calendar-day="${day10}"]`).getByRole("button", { name: "Renew passport" }),
  ).toHaveCSS("font-weight", "500");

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
  await openView(mobileNav, "Calendar");

  const legend = page.getByRole("list", { name: "Dot legend" });
  await expect(legend).toBeVisible();
  await expect(legend.getByRole("listitem")).toHaveText(["Deadline", "Entry"]);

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
      .getByRole("heading", { name: "Any day" }),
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

  await page.goto(`/calendar?mode=month&date=${month}-11`);
  await chooseOption(page.getByLabel("Filter by tag"), "#focus");
  await expect(page).toHaveURL(/tagId=/);
  await expect(page.getByRole("button", { name: "Work tagged" })).toBeVisible();
  await expect(page.getByText("Other task")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("button", { name: "Work tagged" })).toBeVisible();
  await expect(page.getByText("Other task")).toHaveCount(0);

  // Invalid search params fall back cleanly to defaults
  await page.goto("/calendar?mode=bad&date=not-a-date&areaId=bad&tagId=bad");
  await expect(page.getByRole("heading", { level: 1, name: "Calendar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Week", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expect(page.getByRole("button", { name: "Other task" })).toBeVisible();

  // So do years at the edge of what a date can hold, whose week or grid would leave that range.
  for (const date of ["9999-12-31", "0001-01-01"]) {
    await page.goto(`/calendar?date=${date}`);
    await expect(calendarDay(page, today)).toBeVisible();
    await page.goto(`/calendar?mode=month&date=${date}`);
    await expect(calendarDay(page, today)).toBeVisible();
  }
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
  const retry = Promise.withResolvers<void>();
  await page.route(/\/v1\/entries\?.*view=calendar/, async (route) => {
    const url = new URL(route.request().url());
    if (!failSecondPage) {
      await retry.promise;
    }
    if (url.searchParams.has("cursor") && failSecondPage) {
      await route.abort();
      return;
    }
    url.searchParams.set("limit", "2");
    await route.continue({ url: url.toString() });
  });

  await page.goto("/calendar?mode=month");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Could not load Calendar entries.");
  await expect(page.locator(`[data-calendar-day="${day}"]`)).toHaveCount(0);

  failSecondPage = false;
  await alert.getByRole("button", { name: "Retry" }).press("Enter");
  // Retry is disabled or gone while Calendar loads, so the focus waits where the error was.
  await expect(alert.getByRole("button", { name: "Retry", disabled: false })).toHaveCount(0);
  await expect(page.locator(":focus")).toHaveCount(1);
  retry.resolve();
  await expect(alert).toHaveCount(0);
  await expect(page.locator(":focus")).toHaveCount(1);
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

test("desktop opens on the current week, and the mode survives switching, refresh and Back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-week", name: "Calendar Week" });

  const today = localToday();
  await seedEntries(page, [
    { title: "Plan the trip", date: today },
    { title: "Dentist", type: "event", date: today, time: "14:30" },
    { title: "Pay rent", deadline: today },
    { title: "Someday idea", status: "someday", date: today },
  ]);

  await openView(page.getByRole("navigation", { name: "Main navigation" }), "Calendar");
  const week = page.getByRole("button", { name: "Week", exact: true });
  const month = page.getByRole("button", { name: "Month", exact: true });
  const days = page.locator("[data-calendar-day]");
  await expect(week).toHaveAttribute("aria-pressed", "true");
  await expect(days).toHaveCount(7);
  await expect(days.getByRole("heading", { level: 3 }).first()).toHaveAccessibleName(/Monday/);
  await expect(days.getByRole("heading", { level: 3 }).last()).toHaveAccessibleName(/Sunday/);

  // Today is highlighted, with Fixed above Planned and Someday left out.
  const todayColumn = page.locator(`[data-calendar-day="${today}"]`);
  await expect(page.locator('[aria-current="date"]')).toHaveCount(1);
  await expect(todayColumn.locator('[aria-current="date"]')).toBeVisible();
  const fixed = todayColumn.getByRole("list", { name: `${today} Fixed` });
  const planned = todayColumn.getByRole("list", { name: `${today} Planned` });
  await expect(fixed.getByRole("button")).toHaveText([/Deadline: Pay rent/, /14:30.*Dentist/]);
  await expect(planned.getByRole("button")).toHaveText(["Plan the trip"]);
  await expect(page.getByText("Someday idea")).toHaveCount(0);
  const plannedTop = await planned.evaluate((list) => list.getBoundingClientRect().top);
  const fixedBottom = await fixed.evaluate((list) => list.getBoundingClientRect().bottom);
  expect(fixedBottom).toBeLessThanOrEqual(plannedTop);

  // Switching keeps the viewed date, and the mode survives refresh and Back.
  await page.goto("/calendar?date=2026-04-15");
  await expect(page.locator('[data-calendar-day="2026-04-19"]')).toBeVisible();
  await month.click();
  await expect(page).toHaveURL(/mode=month/);
  await expect(page).toHaveURL(/date=2026-04-15/);
  await expect(page.getByRole("heading", { level: 2, name: "April 2026" })).toBeVisible();
  await page.reload();
  await expect(month).toHaveAttribute("aria-pressed", "true");
  await expect(days).toHaveCount(35);
  await week.click();
  await expect(days).toHaveCount(7);
  await expect(page.locator('[data-calendar-day="2026-04-15"]')).toBeVisible();
  await page.goBack();
  await expect(month).toHaveAttribute("aria-pressed", "true");
  await expect(days).toHaveCount(35);

  // The phone keeps the month and day list, whatever mode the address holds.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/calendar?mode=week&date=2026-04-15");
  await expect(days).toHaveCount(35);
  await expect(page.getByRole("region", { name: "Selected day" })).toBeVisible();
  await expect(week).toHaveCount(0);
});

test("a past week spanning two months shows closed entries and both Any day lists", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "cal-span", name: "Calendar Span" });

  await seedEntries(page, [
    { title: "Filed taxes", status: "done", date: "2026-04-29", deadline: "2026-05-01" },
    { title: "Skipped meetup", type: "event", status: "dropped", date: "2026-05-02" },
    { title: "Never finished", date: "2026-04-30" },
    { title: "April goal", date: "2026-04" },
    { title: "May goal", status: "done", date: "2026-05" },
    { title: "June goal", date: "2026-06" },
    { title: "Week before", date: "2026-04-26" },
    { title: "Week after", date: "2026-05-04" },
  ]);

  await page.goto("/calendar?date=2026-04-29");
  await expect(page.locator("[data-calendar-day]").first()).toHaveAttribute(
    "data-calendar-day",
    "2026-04-27",
  );
  await expect(
    page.getByRole("list", { name: "2026-04-29 Planned" }).getByText("Filed taxes"),
  ).toHaveCSS("text-decoration-line", "line-through");
  await expect(page.getByText(/Filed taxes/)).toHaveCount(1);
  await expect(
    page.getByRole("list", { name: "2026-05-02 Fixed" }).getByText("Skipped meetup"),
  ).toHaveCSS("text-decoration-line", "line-through");
  await expect(
    page.getByRole("list", { name: "2026-04-30 Planned" }).getByText("Never finished"),
  ).toBeVisible();

  await expect(page.getByRole("region", { name: /^Any day/ })).toHaveCount(2);
  await expect(
    page.getByRole("region", { name: "Any day in April 2026" }).getByRole("listitem"),
  ).toHaveText(["April goal"]);
  await expect(
    page.getByRole("region", { name: "Any day in May 2026" }).getByRole("listitem"),
  ).toHaveText(["May goal"]);

  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(
    page.getByRole("list", { name: "2026-04-26 Planned" }).getByText("Week before"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(page.locator('[data-calendar-day="2026-04-29"]')).toBeVisible();
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(
    page.getByRole("list", { name: "2026-05-04 Planned" }).getByText("Week after"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.locator(`[data-calendar-day="${localToday()}"]`)).toBeVisible();
});

test("a busy week scrolls to every entry and stays usable with details docked", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await signUpToToday(page, { prefix: "cal-busy", name: "Calendar Busy" });

  const longWord = "Donaudampfschifffahrtsgesellschaftskapitaen".repeat(2);
  await seedEntries(page, [
    ...Array.from({ length: 20 }, (_, index) => ({
      title: `Errand ${index + 1}`,
      date: "2026-04-15",
    })),
    { title: longWord, date: "2026-04-16" },
    { title: `Month ${longWord}`, date: "2026-04" },
  ]);

  await page.goto("/calendar?date=2026-04-15");
  const column = page.locator('[data-calendar-day="2026-04-15"]');
  const planned = column.getByRole("list", { name: "2026-04-15 Planned" });
  await expect(planned.getByRole("button")).toHaveCount(20);
  await expect(page.getByRole("button", { name: /more$/ })).toHaveCount(0);

  const lastErrand = planned.getByRole("button", { name: "Errand 20" });
  await expect(lastErrand).not.toBeInViewport();
  await lastErrand.click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail.getByLabel("Title")).toHaveValue("Errand 20");
  // With details docked the board still scrolls, and the day headings stay in sight.
  await lastErrand.scrollIntoViewIfNeeded();
  await expect(lastErrand).toBeInViewport({ ratio: 1 });
  await expect(column.getByRole("heading", { level: 3 })).toBeInViewport({ ratio: 1 });

  const longButton = page
    .locator('[data-calendar-day="2026-04-16"]')
    .getByRole("listitem")
    .getByRole("button");
  const monthButton = page
    .getByRole("region", { name: "Any day in April 2026" })
    .getByRole("listitem")
    .getByRole("button");
  for (const element of [longButton, monthButton, page.locator("html")]) {
    expect(await element.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  }

  // Another entry opens from the board while details are docked.
  await longButton.click();
  await expect(detail.getByLabel("Title")).toHaveValue(longWord);
});

test("dragging in Week replans Planned entries, refuses the rest, and can be undone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  // A Wednesday whose week holds past days, later days and two months.
  await page.clock.setFixedTime(new Date(2026, 3, 29, 10));
  await signUpToToday(page, { prefix: "cal-drag", name: "Calendar Drag" });

  await seedEntries(page, [
    { title: "Late chore", date: "2026-04-27" },
    { title: "Chase quote", status: "waiting", date: "2026-04-29", deadline: "2026-05-02" },
    { title: "Dentist", type: "event", date: "2026-04-30", time: "14:30" },
    { title: "Filed taxes", status: "done", date: "2026-04-29" },
    { title: "Dropped trip", status: "dropped", date: "2026-04" },
    { title: "Street fair", type: "event", date: "2026-04" },
  ]);
  const patches: unknown[] = [];
  page.on("request", (request) => {
    // Undo goes through the batch operation instead.
    if (request.method() === "PATCH" && !request.url().endsWith("/batch")) {
      patches.push(request.postDataJSON());
    }
  });

  await page.goto("/calendar");
  const april = page.getByRole("region", { name: "Any day in April 2026" });
  const may = page.getByRole("region", { name: "Any day in May 2026" });
  const toast = page.getByRole("status");

  // Allowed targets show while dragging; past days, and the day it is on, do not take the drop.
  await entryCard(page, "Late chore").hover();
  await page.mouse.down();
  await calendarDay(page, "2026-04-28").hover();
  await calendarDay(page, "2026-04-28").hover();
  await expect(page.locator('[data-drop="allowed"]')).toHaveCount(7);
  await expect(page.locator('[data-drop="refused"]')).toHaveCount(1);
  await expect(calendarDay(page, "2026-04-28")).toHaveAttribute("data-drop", "refused");
  await page.mouse.up();
  await expect(page.locator("[data-drop]")).toHaveCount(0);
  await expect(plannedList(page, "2026-04-27").getByRole("button")).toHaveText(["Late chore"]);

  // Fixed and closed entries, and a Deadline's own card, do not move.
  for (const title of [/Dentist/, "Filed taxes", "Dropped trip"]) {
    await entryCard(page, title).dragTo(calendarDay(page, "2026-05-01"));
  }
  await page
    .getByRole("button", { name: /Deadline: Chase quote/ })
    .dragTo(calendarDay(page, "2026-05-01"));
  await expect(calendarDay(page, "2026-05-01").getByRole("listitem")).toHaveCount(0);
  expect(patches).toEqual([]);

  // A day to today, then Undo back to the past day.
  await entryCard(page, "Late chore").dragTo(calendarDay(page, "2026-04-29"));
  await expect(plannedList(page, "2026-04-29").getByText("Late chore")).toBeVisible();
  await expect(toast).toContainText('Updated date for "Late chore"');
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(plannedList(page, "2026-04-27").getByText("Late chore")).toBeVisible();

  // A Waiting entry to a later month: only its Date changes.
  await entryCard(page, "Chase quote").dragTo(may);
  await expect(may.getByRole("listitem")).toHaveText(["Chase quote"]);
  await expect(toast).toContainText('Updated date for "Chase quote"');
  await expect(page.getByRole("button", { name: /Deadline: Chase quote/ })).toBeVisible();
  await entryCard(page, "Chase quote").click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail.getByLabel("Status", { exact: true })).toHaveCount(0);
  await expect(detail.getByRole("button", { name: "Waiting", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(detail.getByRole("button", { name: /^Deadline:/ })).toHaveText(
    shownDate("2026-05-02"),
  );
  await detail.getByRole("button", { name: "Close entry details" }).click();

  // A month-list Event becomes Fixed on its new day, and then stays put.
  await page.getByRole("button", { name: /Street fair/ }).dragTo(calendarDay(page, "2026-05-01"));
  await expect(
    page.getByRole("list", { name: "2026-05-01 Fixed" }).getByText("Street fair"),
  ).toBeVisible();
  await expect(april.getByText("Street fair")).toHaveCount(0);
  await expect(toast).toContainText('Updated date for "Street fair"');
  await page.getByRole("button", { name: /Street fair/ }).dragTo(calendarDay(page, "2026-05-02"));
  await expect(calendarDay(page, "2026-05-02").getByText("Street fair")).toHaveCount(0);

  expect(patches).toEqual([{ date: "2026-04-29" }, { date: "2026-05" }, { date: "2026-05-01" }]);
});

test("a failed move returns the entry with an error, and details offer the same change by keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.setFixedTime(new Date(2026, 3, 29, 10));
  await signUpToToday(page, { prefix: "cal-fail", name: "Calendar Fail" });
  await seedEntries(page, [{ title: "Water plants", date: "2026-04-29" }]);

  await page.goto("/calendar");
  const entry = page.getByRole("button", { name: "Water plants", exact: true });
  const friday = page.locator('[data-calendar-day="2026-05-01"]');
  let failMove = () => {};
  const held = new Promise<void>((resolve) => {
    failMove = resolve;
  });
  await page.route(/\/v1\/entries\/[^/?]+/, async (route) => {
    if (route.request().method() !== "PATCH") {
      await route.fallback();
      return;
    }
    await held;
    await route.abort();
  });
  await entry.dragTo(friday);
  await expect(plannedList(page, "2026-05-01").getByText("Water plants")).toBeVisible();
  failMove();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText('Could not move "Water plants". Please try again.');
  await expect(alert).not.toContainText("Failed to fetch");
  await expect(plannedList(page, "2026-04-29").getByText("Water plants")).toBeVisible();
  await expect(plannedList(page, "2026-05-01")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.unrouteAll();

  // Unsaved edits in the docked details keep the Date set by a drag.
  await entry.click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await detail.getByLabel("Title").fill("Water the plants");
  await entry.dragTo(friday);
  await expect(alert).toHaveCount(0);
  await expect(detail.getByRole("button", { name: /^Date:/ })).toHaveText(shownDate("2026-05-01"));
  await expect(detail.getByLabel("Title")).toHaveValue("Water the plants");
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(plannedList(page, "2026-05-01").getByText("Water the plants")).toBeVisible();

  // The same change from details, by keyboard only.
  await plannedList(page, "2026-05-01").getByRole("button").focus();
  await page.keyboard.press("Enter");
  await detail.getByRole("button", { name: "Month", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(detail.getByRole("button", { name: /^Date:/ })).toHaveText(shownDate("2026-05"));
  await detail.getByRole("button", { name: "Save" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("region", { name: "Any day in May 2026" }).getByText("Water the plants"),
  ).toBeVisible();

  // Month and the phone offer no dragging.
  await page.goto("/calendar?mode=month");
  await expect(page.locator("[data-calendar-day]").first()).toBeVisible();
  await expect(page.locator('[draggable="true"]')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/calendar?mode=week");
  await expect(page.getByRole("region", { name: "Selected day" })).toBeVisible();
  await expect(page.locator('[draggable="true"]')).toHaveCount(0);
});

test("a Week left open past midnight moves today on and refuses a drop on yesterday", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install({ time: new Date(2026, 3, 29, 23, 58) });
  await signUpToToday(page, { prefix: "cal-night", name: "Calendar Night" });
  await seedEntries(page, [{ title: "Late chore", date: "2026-04-28" }]);

  await page.goto("/calendar");
  const highlighted = page.locator('[aria-current="date"]');
  await expect(calendarDay(page, "2026-04-29").locator(highlighted)).toBeVisible();
  await page.clock.fastForward("05:00");
  await expect(calendarDay(page, "2026-04-30").locator(highlighted)).toBeVisible();
  await expect(highlighted).toHaveCount(1);

  await entryCard(page, "Late chore").hover();
  await page.mouse.down();
  await calendarDay(page, "2026-04-29").hover();
  await calendarDay(page, "2026-04-29").hover();
  await expect(calendarDay(page, "2026-04-29")).toHaveAttribute("data-drop", "refused");
  await expect(calendarDay(page, "2026-04-30")).toHaveAttribute("data-drop", "allowed");
  await page.mouse.up();
});

test("tablet week shows a scroll edge while days are out of sight, and phone labels count deadlines", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await signUpToToday(page, { prefix: "cal-a11y", name: "Calendar A11y" });
  const deadlineDay = "2026-04-15";
  const singleEntryDay = "2026-04-16";
  await seedEntries(page, [
    { title: "Pay taxes", deadline: deadlineDay },
    { title: "Buy milk", date: singleEntryDay },
    { title: "April note", date: "2026-04" },
  ]);

  await page.goto("/calendar?date=2026-04-15");
  await expect(page.getByRole("heading", { name: "Any day in April 2026" })).toHaveCSS(
    "font-weight",
    "800",
  );
  await expect(page.locator('[data-scroll-edge="right"]')).toBeVisible();
  await expect(page.locator('[data-scroll-edge="left"]')).toHaveCount(0);

  // Scroll the week board all the way to the right: right edge disappears, left edge shows.
  await page.locator('[data-calendar-day="2026-04-19"]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-scroll-edge="left"]')).toBeVisible();
  await expect(page.locator('[data-scroll-edge="right"]')).toHaveCount(0);

  // Phone month labels count entries and active Deadlines with proper plurals.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/calendar?date=2026-04-15");
  await expect(
    page.locator(`[data-calendar-day="${deadlineDay}"] button`).first(),
  ).toHaveAccessibleName(/1 entry, 1 deadline/);
  await expect(
    page.locator(`[data-calendar-day="${singleEntryDay}"] button`).first(),
  ).toHaveAccessibleName(/1 entry$/);
  await expect(page.getByRole("list", { name: "Dot legend" })).toBeVisible();
});

test.describe("touch screen", () => {
  test.use({ hasTouch: true });

  test("calendar arrows and range controls have 44px non-overlapping hit areas", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await signUpToToday(page, { prefix: "cal-touch", name: "Calendar Touch" });
    await page.goto("/calendar");

    const range = page.getByRole("group", { name: "Calendar range" });
    await expect(range.getByRole("button", { name: "Week", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(range.getByRole("button", { name: "Month", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    const prev = page.getByRole("button", { name: "Previous week" });
    const todayBtn = page.getByRole("button", { name: "Today", exact: true });
    const next = page.getByRole("button", { name: "Next week" });
    const [prevBox, todayBox, nextBox] = await Promise.all([
      prev.boundingBox(),
      todayBtn.boundingBox(),
      next.boundingBox(),
    ]);
    if (prevBox === null || todayBox === null || nextBox === null) {
      throw new Error("Expected calendar stepper button bounding boxes");
    }
    for (const box of [prevBox, todayBox, nextBox]) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect(prevBox.x + prevBox.width).toBeLessThanOrEqual(todayBox.x + 0.5);
    expect(todayBox.x + todayBox.width).toBeLessThanOrEqual(nextBox.x + 0.5);
  });
});

for (const { device, viewport } of [
  { device: "desktop", viewport: { width: 1280, height: 900 } },
  { device: "phone", viewport: { width: 390, height: 844 } },
]) {
  test(`${device} month opens when an Any day entry has a Deadline, and its stepper stays put`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await signUpToToday(page, { prefix: `cal-any-${device}`, name: "Calendar Any Day" });
    await seedEntries(page, [
      { title: "File tax return", date: "2027-01", deadline: "2027-01-31" },
    ]);

    await page.goto("/calendar?mode=month&date=2026-12-01");
    const next = page.getByRole("button", { name: "Next month" });
    const before = await next.boundingBox();
    await next.click();

    await expect(page.getByRole("heading", { level: 2, name: "January 2027" })).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Any day" })
        .getByRole("button", { name: "File tax return", exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    // Headings differ in width, so the stepper must not sit after one.
    expect(await next.boundingBox()).toEqual(before);
  });
}
