import { expect, test } from "@playwright/test";
import { signUpToToday } from "./helpers.ts";

const API_ORIGIN = process.env.VITE_API_ORIGIN ?? "http://localhost:5000";

test("desktop daily loop: capture, Inbox badge, quick re-date, detail edit, Done, delete", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "daily", name: "Daily Owner" });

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
  await expect(page.getByText("Read architecture notes", { exact: true })).toBeHidden();
  await expect(page.getByLabel("1 in Inbox")).toHaveCount(0);

  // Return to Today, open detail drawer, edit Title/Body/Area, save, reload.
  await page.getByRole("link", { name: "Today" }).first().click();
  await expect(page).toHaveURL(/\/today$/);
  await page.getByText("Read architecture notes", { exact: true }).click();

  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail).toBeVisible();
  await detail.getByLabel("Title").fill("Read BuJo notes");
  await detail.getByLabel("Body").fill("Key ideas for v1.");
  await detail.getByLabel("Area").selectOption({ label: "Work" });
  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toBeHidden();

  await page.reload();
  await expect(page.getByText("Read BuJo notes")).toBeVisible();
  await expect(page.getByRole("group", { name: "Today entries" }).getByText("Work")).toBeVisible();

  // 1-tap Done removes the entry from Today.
  await page.getByRole("button", { name: "Mark Water plants done" }).click();
  await expect(page.getByText("Water plants", { exact: true })).toBeHidden();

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
  await signUpToToday(page, { prefix: "daily", name: "Daily Owner" });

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
  await expect(page.getByRole("dialog", { name: "Entry details" })).toBeVisible();
});

test("detail sheet reflects live query updates for the selected entry", async ({ page }) => {
  await signUpToToday(page, { prefix: "live-sheet", name: "Live Sheet Owner" });

  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Original title");
  await todayInput.press("Enter");
  await expect(page.getByText("Original title")).toBeVisible();

  await page.getByText("Original title").click();
  const detail = page.getByRole("complementary", { name: "Entry details" });
  await expect(detail.getByLabel("Title")).toHaveValue("Original title");

  await page.evaluate(async (apiOrigin) => {
    const allRes = await fetch(`${apiOrigin}/v1/entries?view=all`, { credentials: "include" });
    const data: unknown = await allRes.json();
    const items =
      typeof data === "object" && data !== null && "items" in data && Array.isArray(data.items)
        ? data.items
        : [];
    const target = items.find(
      (item): item is { id: string; title: string } =>
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        typeof item.id === "string" &&
        "title" in item &&
        item.title === "Original title",
    );
    if (!target) {
      throw new Error("Original title entry not found");
    }
    const patchRes = await fetch(`${apiOrigin}/v1/entries/${target.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "Updated externally",
        body: "Live body update",
      }),
    });
    if (!patchRes.ok) {
      throw new Error(`PATCH failed: ${patchRes.status}`);
    }
    window.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  }, API_ORIGIN);

  await expect(detail.getByLabel("Title")).toHaveValue("Updated externally");
  await expect(detail.getByLabel("Body")).toHaveValue("Live body update");
});
