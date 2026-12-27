import { randomUUID } from "node:crypto";
import { formatLocalCalendarDate } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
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

export async function seedEntries(
  page: Page,
  entries: readonly {
    title: string;
    status?: "waiting";
    date?: string;
    time?: string;
    deadline?: string;
  }[],
) {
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
