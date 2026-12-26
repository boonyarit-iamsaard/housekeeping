import { expect, test } from "@playwright/test";
import { signUpToToday } from "./helpers.ts";

const VIEWS = ["Today", "Inbox", "Future Log", "Waiting", "Someday", "Stale", "All", "Areas"];

test("layout switches at 768px and quick capture opens from every view", async ({ page }) => {
  await signUpToToday(page, { prefix: "shell" });
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  const capture = page.getByRole("dialog", { name: "Capture entry" });

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(mobileNav).toBeHidden();
  for (const view of VIEWS) {
    await mainNav.getByRole("link", { name: view }).click();
    await expect(page.getByRole("heading", { level: 1, name: view })).toBeVisible();
    await page.getByRole("button", { name: "New entry" }).click();
    await expect(capture.getByLabel("Entry title")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(capture).toBeHidden();
  }

  await page.setViewportSize({ width: 767, height: 900 });
  await expect(mainNav).toBeHidden();
  for (const view of VIEWS) {
    const tab = mobileNav.getByRole("link", { name: view });
    if ((await tab.count()) > 0) {
      await tab.click();
    } else {
      await mobileNav.getByRole("button", { name: "More" }).click();
      await page
        .getByRole("dialog", { name: "More views" })
        .getByRole("link", { name: view })
        .click();
    }
    await expect(page.getByRole("heading", { level: 1, name: view })).toBeVisible();
    await page.getByRole("button", { name: "Capture entry" }).click();
    await expect(capture.getByLabel("Entry title")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(capture).toBeHidden();
  }
});

test("phone sheets hold keyboard focus, return it on close, and offer sign out", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "shell" });

  const more = page.getByRole("button", { name: "More" });
  const sheet = page.getByRole("dialog", { name: "More views" });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(sheet.getByRole("button", { name: "Close more views" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(more).toBeFocused();

  await page.keyboard.press("Enter");
  await sheet.getByRole("button", { name: "Sign out" }).press("Enter");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("tag suggestions and the date menu work by keyboard", async ({ page }) => {
  await signUpToToday(page, { prefix: "shell" });
  const title = page.getByLabel("Entry title");
  for (const name of ["First entry", "Second entry"]) {
    await title.fill(name);
    await title.press("Enter");
    await expect(page.getByText(name)).toBeVisible();
  }

  const detail = page.getByRole("dialog", { name: "Edit entry" });
  await page.getByText("First entry").click();
  await detail.getByLabel("Add tag").fill("errands");
  await detail.getByLabel("Add tag").press("Enter");
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();
  await expect(page.getByRole("listitem").filter({ hasText: "#errands" })).toBeVisible();

  await page.getByText("Second entry").click();
  await detail.getByLabel("Add tag").focus();
  await page.keyboard.press("Tab");
  const suggestion = detail.getByRole("option", { name: "#errands" });
  await expect(suggestion).toBeFocused();

  // Escape closes only the suggestions, so the edit survives.
  await page.keyboard.press("Escape");
  await expect(suggestion).toBeHidden();
  await expect(detail).toBeVisible();

  await detail.getByLabel("Add tag").fill("err");
  await page.keyboard.press("Tab");
  await expect(suggestion).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(detail.getByRole("button", { name: "Remove tag errands" })).toBeVisible();
  await expect(detail.getByLabel("Add tag")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  const redate = page.getByRole("button", { name: "Re-date Second entry" });
  await redate.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("menuitem", { name: "Today" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(redate).toBeFocused();
});
