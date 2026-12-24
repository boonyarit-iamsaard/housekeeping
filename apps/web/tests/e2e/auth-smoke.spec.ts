import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("two-origin sign-up, reload persistence, and sign-out flow", async ({ page }) => {
  const email = `owner-${randomUUID()}@example.com`;
  const name = "Owner User";
  const password = "correct horse battery staple";

  // Signed-out visit to guarded shell redirects to sign-in.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  // Sign-up link is visible when GET /sign-up reports "open".
  await page.getByRole("link", { name: "Create one" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);

  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  // Signed-in user reaches the guarded app shell.
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: `Welcome, ${name}` })).toBeVisible();
  await expect(page.getByText(email).first()).toBeVisible();

  // Reload preserves the authenticated cross-origin cookie session.
  await page.reload();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: `Welcome, ${name}` })).toBeVisible();

  // Sign out clears the session and returns to sign-in.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  // Guarded shell redirects to sign-in again after sign-out.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in$/);
});
