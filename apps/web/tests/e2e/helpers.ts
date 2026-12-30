import { randomUUID } from "node:crypto";
import { formatLocalCalendarDate } from "@housekeeping/domain/entry";
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

const API_ORIGIN = process.env.VITE_API_ORIGIN ?? "http://localhost:5000";

export function localToday(): string {
  return formatLocalCalendarDate();
}

export interface SignUpToTodayOptions {
  prefix?: string;
  name?: string;
}

export async function signUpToToday(
  page: Page,
  { prefix = "owner", name = "Test Owner" }: Readonly<SignUpToTodayOptions> = {},
): Promise<void> {
  const email = `${prefix}-${randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct horse battery staple");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
}

// Content only that view shows. The address and heading change while the old view is still on screen.
const VIEW_CONTENT = {
  Today: (page: Page) => page.getByPlaceholder("Add a task for today…"),
  Inbox: (page: Page) => page.getByPlaceholder("Capture a fleeting thought…"),
  Calendar: (page: Page) => page.getByRole("button", { name: /^Previous (week|month)$/ }),
  "Future Log": (page: Page) => page.getByRole("navigation", { name: "Jump to year" }),
  Waiting: (page: Page) => page.getByPlaceholder("Add a waiting entry…"),
  Someday: (page: Page) => page.getByPlaceholder("Add a someday idea…"),
  Stale: (page: Page) => page.getByText("Open tasks and events more than 7 days overdue"),
  All: (page: Page) => page.getByPlaceholder("Search title and body…"),
  Areas: (page: Page) => page.getByLabel("New area name"),
};

/** Follows a view's link in `nav` and waits until that view has replaced the old one. */
export async function openView(nav: Locator, view: keyof typeof VIEW_CONTENT): Promise<void> {
  await nav.getByRole("link", { name: view }).click();
  const path = view.toLowerCase().replace(" ", "-");
  await expect(nav.page()).toHaveURL(new RegExp(`/${path}(\\?|$)`));
  await expect(VIEW_CONTENT[view](nav.page())).toBeVisible();
}

export interface SeedPayload {
  title: string;
  type?: "task" | "event" | "note";
  status?: "open" | "waiting" | "someday" | "done" | "dropped";
  date?: string | null;
  time?: string | null;
  deadline?: string | null;
  areaId?: string;
  tags?: string[];
}

export async function seedEntries(page: Page, entries: readonly SeedPayload[]) {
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

/** Picks a day (`YYYY-MM-DD`) or a month (`YYYY-MM`) in a calendar or month grid already on screen. */
export async function pickDate(scope: Locator, date: string): Promise<void> {
  const [year = "", month = "", day] = date.split("-");
  if (day !== undefined) {
    const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long" }).format(
      new Date(Date.UTC(Number(year), Number(month) - 1, 1)),
    );
    await chooseOption(scope.getByRole("combobox", { name: "Choose the Year" }), year);
    await chooseOption(scope.getByRole("combobox", { name: "Choose the Month" }), monthLabel);
    await scope.locator(`[data-day="${date}"]`).getByRole("button").click();
    return;
  }
  const shownYear = await scope.locator("[data-month]").first().getAttribute("data-month");
  const steps = Number(year) - Number(shownYear?.slice(0, 4));
  const step = scope.getByRole("button", { name: steps < 0 ? "Previous year" : "Next year" });
  for (let count = 0; count < Math.abs(steps); count += 1) {
    await step.click();
  }
  await scope.locator(`[data-month="${date}"]`).click();
}

/** Opens a date field, picks a day or a month, and waits for the picker to close. */
export async function chooseDate(field: Locator, date: string): Promise<void> {
  await field.click();
  const picker = field.page().getByRole("dialog", { name: /^Choose a/ });
  await pickDate(picker, date);
  await expect(picker).toBeHidden();
}

/** A date as its field shows it, in the browser's `en-US` locale. */
export function shownDate(date: string): string {
  const isDay = date.length === 10;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: isDay ? "short" : "long",
    day: isDay ? "numeric" : undefined,
  }).format(new Date(`${isDay ? date : `${date}-01`}T12:00:00`));
}

/** Checks the chosen day or month of a calendar or month grid. */
export async function expectChosen(scope: Locator, date: string): Promise<void> {
  await expect(
    scope.locator(
      `[data-day="${date}"][aria-selected="true"], [data-month="${date}"][aria-pressed="true"]`,
    ),
  ).toBeVisible();
}

/** Picks an option by its visible label from a Base UI `Select` combobox. */
export async function chooseOption(trigger: Locator, label: string): Promise<void> {
  await trigger.click();
  const listbox = trigger.page().getByRole("listbox");
  await listbox.getByRole("option", { name: label, exact: true }).click();
  await expect(listbox).toBeHidden();
}
