import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

async function signUpToToday(page: Page) {
  const email = `daily-${randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Daily Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct horse battery staple");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
}

test("desktop daily loop: capture, Inbox badge, quick re-date, detail edit, Done, delete", async ({
  page,
}) => {
  await signUpToToday(page);

  // Inline capture in Today pre-fills today's date chip.
  const todayInput = page.getByLabel("Entry title");
  await expect(page.getByRole("button", { name: "Clear default date" })).toBeVisible();
  await todayInput.fill("Water plants");
  await todayInput.press("Enter");
  await expect(page.getByText("Water plants")).toBeVisible();

  // Global capture defaults to Inbox and updates the live Inbox badge.
  await page.getByRole("button", { name: "New entry" }).click();
  const dialog = page.getByRole("dialog", { name: "Capture entry" });
  await dialog.getByLabel("Entry title").fill("Read architecture notes");
  await dialog.getByLabel("Entry title").press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("1 in Inbox").first()).toBeVisible();

  // Navigate to Inbox and quick re-date the entry to Today.
  await page.getByRole("link", { name: /Inbox/ }).first().click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByText("Read architecture notes")).toBeVisible();
  await page.getByRole("button", { name: "Re-date Read architecture notes" }).click();
  await page.getByRole("menuitem", { name: "Today" }).click();
  await expect(page.getByText("Read architecture notes")).toBeHidden();
  await expect(page.getByLabel("1 in Inbox")).toHaveCount(0);

  // Return to Today, open detail drawer, edit Title/Body/Area, save, reload.
  await page.getByRole("link", { name: "Today" }).first().click();
  await expect(page).toHaveURL(/\/today$/);
  await page.getByText("Read architecture notes").click();

  const detail = page.getByRole("dialog", { name: "Edit entry" });
  await expect(detail).toBeVisible();
  await detail.getByLabel("Title").fill("Read BuJo notes");
  await detail.getByLabel("Body").fill("Key ideas for v1.");
  await detail.getByLabel("Area").selectOption({ label: "Work" });
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  await page.reload();
  await expect(page.getByText("Read BuJo notes")).toBeVisible();
  await expect(page.getByText("Work").first()).toBeVisible();

  // 1-tap Done removes the entry from Today.
  await page.getByRole("button", { name: "Mark Water plants done" }).click();
  await expect(page.getByText("Water plants")).toBeHidden();

  // Hard-delete from the detail drawer removes the remaining entry.
  await page.getByText("Read BuJo notes").click();
  await detail.getByRole("button", { name: "Delete" }).click();
  await detail.getByRole("button", { name: "Confirm delete" }).click();
  await expect(detail).toBeHidden();
  await expect(page.getByText("Read BuJo notes")).toBeHidden();
});

test("mobile daily loop: bottom bar badge, FAB capture, and detail bottom sheet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page);

  // Floating + button captures to Inbox and updates the mobile bottom bar badge.
  await page.getByRole("button", { name: "Capture entry" }).click();
  const dialog = page.getByRole("dialog", { name: "Capture entry" });
  await dialog.getByLabel("Entry title").fill("Mobile inbox idea");
  await dialog.getByLabel("Entry title").press("Enter");
  await expect(dialog).toBeHidden();

  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(mobileNav.getByLabel("1 in Inbox")).toBeVisible();

  await mobileNav.getByRole("link", { name: /Inbox/ }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await page.getByText("Mobile inbox idea").click();
  await expect(page.getByRole("dialog", { name: "Edit entry" })).toBeVisible();
});
