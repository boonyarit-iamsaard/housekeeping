import { randomUUID } from "node:crypto";
import { formatLocalCalendarDate } from "@housekeeping/domain/entry";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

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
