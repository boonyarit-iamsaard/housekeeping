import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("two-origin sign-up, reload persistence, sign-out, and return sign-in flow", async ({
  page,
}) => {
  const email = `owner-${randomUUID()}@example.com`;
  const name = "Owner User";
  const password = "correct horse battery staple";

  // Signed-out visit to guarded shell redirects to sign-in.
  await page.goto("/today");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  // Sign-up link is visible when GET /sign-up reports "open".
  await page.getByRole("link", { name: "Create one" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);

  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  // Signed-in user lands directly on Today.
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await expect(page.getByText(email).first()).toBeVisible();

  // Reload preserves the authenticated cross-origin cookie session.
  await page.reload();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();

  // Sign out clears the session and returns to sign-in.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  // Guarded shell redirects to sign-in again after sign-out.
  await page.goto("/today");
  await expect(page).toHaveURL(/\/sign-in$/);

  // The same account signs back in, past the signed-out session read.
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByText(email).first()).toBeVisible();
});

test("closed sign-up hides the link and the form", async ({ page }) => {
  // The page and the API both serve /sign-up; only the API read is changed.
  await page.route("**/sign-up", async (route) => {
    if (route.request().resourceType() === "document") {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    await route.fulfill({ response, json: { signUp: "closed" } });
  });

  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create one" })).toHaveCount(0);

  await page.goto("/sign-up");
  await expect(page.getByText("Sign up closed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" })).toHaveCount(0);
  await page.getByRole("link", { name: "Back to sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("a failed sign-in explains itself and keeps the form and the focus", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(`nobody-${randomUUID()}@example.com`);
  await page.getByLabel("Password").fill("not the password");
  const submit = page.getByRole("button", { name: "Sign in" });
  await submit.press("Enter");

  await expect(page.getByRole("alert")).toContainText("Invalid email or password");
  await expect(submit).toBeFocused();
  await expect(page.getByLabel("Password")).toHaveValue("not the password");
});

test("server errors on sign-in and sign-up show plain messages and keep input", async ({
  page,
}) => {
  await page.route("**/api/auth/sign-in/email", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ message: "Request failed with status 500" }),
    }),
  );
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByLabel("Password").fill("my secret password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("Could not sign you in. Please try again.");
  await expect(page.getByRole("alert")).not.toContainText("Request failed with status 500");
  await expect(page.getByLabel("Email")).toHaveValue("owner@example.com");
  await expect(page.getByLabel("Password")).toHaveValue("my secret password");

  await page.route("**/api/auth/sign-up/email", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ message: "Internal Server Error" }),
    }),
  );
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("New Owner");
  await page.getByLabel("Email").fill("new-owner@example.com");
  await page.getByLabel("Password").fill("correct horse battery staple");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Could not create your account. Please try again.",
  );
  await expect(page.getByRole("alert")).not.toContainText("Internal Server Error");
  await expect(page.getByLabel("Name")).toHaveValue("New Owner");
  await expect(page.getByLabel("Email")).toHaveValue("new-owner@example.com");
  await expect(page.getByLabel("Password")).toHaveValue("correct horse battery staple");
});

test("a failed sign-up check says so, and can be tried again", async ({ page }) => {
  let failing = true;
  let slow: PromiseWithResolvers<void> | undefined;
  await page.route("**/sign-up", async (route) => {
    await slow?.promise;
    await (failing && route.request().resourceType() !== "document"
      ? route.fulfill({ status: 503, json: {} })
      : route.continue());
  });

  // Not knowing is not the same as closed, so the way in stays.
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Create one" }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Could not check whether sign-up is open.");
  await expect(page.getByText("New accounts are turned off")).toHaveCount(0);

  const tryAgain = page.getByRole("button", { name: "Try again" });
  await tryAgain.press("Enter");
  await expect(tryAgain).toBeEnabled();
  await expect(alert).toBeVisible();
  await expect(tryAgain).toBeFocused();

  failing = false;
  slow = Promise.withResolvers<void>();
  await tryAgain.press("Enter");
  // Longer than the wait before the loading outline, which must not replace the message.
  await page.waitForTimeout(600);
  await expect(page.getByRole("button", { name: "Checking…" })).toBeDisabled();
  slow.resolve();
  await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
  await expect(page.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Name")).toBeFocused();
});

for (const request of ["**/api/auth/get-session", "**/sign-up"]) {
  test(`signed-out pages say that they are loading while ${request} is slow`, async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    await page.route(request, async (route) => {
      await gate.promise;
      await route.continue();
    });
    await page.goto("/sign-in");
    await expect(page.getByRole("status")).toHaveText("Loading");
    gate.resolve();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveCount(0);
  });
}

test("an unreachable server is explained in plain words", async ({ page }) => {
  await page.route("**/api/auth/get-session", (route) => route.abort());
  await page.goto("/sign-in");
  await expect(page.getByText("Housekeeping could not load.")).toBeVisible();
  await expect(page.getByText("Failed to fetch")).toHaveCount(0);

  await page.unroute("**/api/auth/get-session");
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
