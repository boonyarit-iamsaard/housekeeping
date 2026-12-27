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
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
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
    await scope.getByLabel("Choose the Year").selectOption(year);
    await scope.getByLabel("Choose the Month").selectOption(String(Number(month) - 1));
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
