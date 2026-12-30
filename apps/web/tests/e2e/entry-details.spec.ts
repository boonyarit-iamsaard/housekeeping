import { expect, test } from "@playwright/test";
import { chooseOption, localToday, openView, seedEntries, signUpToToday } from "./helpers.ts";

test("detail drawer keeps the same 480px modal layout from 768px up, preserves unsaved edits on resize, and respects reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signUpToToday(page, { prefix: "detail-layout", name: "Detail Layout Owner" });

  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Plan summer trip");
  await todayInput.press("Enter");
  await expect(page.getByText("Plan summer trip")).toBeVisible();

  const main = page.getByRole("main");
  const mainWidthBefore = await main.evaluate((el) => el.getBoundingClientRect().width);

  await page.getByText("Plan summer trip").click();
  const drawer = page.getByRole("dialog", { name: "Entry details" });
  const panel = drawer.locator("> div");
  await expect(drawer).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Entry details" })).toHaveCount(0);

  const checkDesktopDrawer = async (viewportWidth: number) => {
    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    if (box === null) {
      throw new Error("Expected Entry details drawer panel bounding box");
    }
    expect(Math.round(box.width)).toBe(480);
    expect(Math.round(box.x + box.width)).toBe(viewportWidth);
    expect(Math.round(box.height)).toBe(900);
    const radii = await panel.evaluate((el) => {
      const styles = getComputedStyle(el);
      return {
        topLeft: styles.borderTopLeftRadius,
        bottomLeft: styles.borderBottomLeftRadius,
      };
    });
    expect(radii).toEqual({ topLeft: "18px", bottomLeft: "18px" });
  };

  await checkDesktopDrawer(1440);
  expect(await main.evaluate((el) => el.getBoundingClientRect().width)).toBe(mainWidthBefore);

  await drawer.getByLabel("Title").fill("Plan autumn trip");
  await drawer.getByLabel("Body").fill("Check train times");

  // Resize to 1280px: same 480px drawer, list keeps its width, edits survive.
  await page.setViewportSize({ width: 1280, height: 900 });
  const mainWidthAt1280 = await main.evaluate((el) => el.getBoundingClientRect().width);
  await expect(drawer).toBeVisible();
  await checkDesktopDrawer(1280);
  await expect(drawer.getByLabel("Title")).toHaveValue("Plan autumn trip");
  await expect(drawer.getByLabel("Body")).toHaveValue("Check train times");

  // Resize to 768px: same 480px drawer, edits survive.
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(drawer).toBeVisible();
  await checkDesktopDrawer(768);
  await expect(drawer.getByLabel("Title")).toHaveValue("Plan autumn trip");

  // Resize to 390px phone full-size sheet: edits survive and actions remain visible.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByLabel("Title")).toHaveValue("Plan autumn trip");
  await expect(drawer.getByRole("group", { name: "Entry actions" })).toBeVisible();

  // Resize back to 1280px and save; the list width is unchanged.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByLabel("Title")).toHaveValue("Plan autumn trip");
  await drawer.getByRole("button", { name: "Save" }).click();
  await expect(drawer).toHaveCount(0);
  expect(await main.evaluate((el) => el.getBoundingClientRect().width)).toBe(mainWidthAt1280);
  await expect(page.getByText("Plan autumn trip")).toBeVisible();

  // Motion: animates in from the right normally, and does not animate with reduced motion on.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByText("Plan autumn trip").click();
  await expect(drawer).toBeVisible();
  expect(await panel.evaluate((el) => getComputedStyle(el).animationName)).toBe("drawer-enter");
  await drawer.getByRole("button", { name: "Close entry details" }).click();
  await expect(drawer).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByText("Plan autumn trip").click();
  await expect(drawer).toBeVisible();
  expect(await panel.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});

test("phone rows keep the bullet and open full-size details with actions beneath the fields", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "detail-phone", name: "Phone Owner" });

  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Call dentist");
  await todayInput.press("Enter");
  await expect(page.getByText("Call dentist")).toBeVisible();

  await expect(page.getByRole("button", { name: "Mark Call dentist done" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Re-date Call dentist" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Move Call dentist to Waiting" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Move Call dentist to Someday" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Drop Call dentist" })).toBeHidden();

  await page.getByText("Call dentist").click();
  const sheet = page.getByRole("dialog", { name: "Entry details" });
  await expect(sheet).toBeVisible();

  const dialogBox = await sheet.boundingBox();
  expect(dialogBox?.height).toBeGreaterThanOrEqual(840);

  const actions = sheet.getByRole("group", { name: "Entry actions" });
  await expect(actions.getByRole("button", { name: "Mark done" })).toBeVisible();
  await expect(actions.getByRole("button", { name: /^Re-date/ })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Waiting" })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Someday" })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Drop" })).toBeVisible();

  await actions.getByRole("button", { name: "Mark done" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Reopen Call dentist" })).toBeVisible();
});

for (const { label, width, height } of [
  { label: "desktop drawer", width: 1280, height: 900 },
  { label: "phone full-size", width: 390, height: 844 },
] as const) {
  test(`entry details show fields and actions in order on ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signUpToToday(page, { prefix: "detail-order", name: "Order Owner" });
    await seedEntries(page, [{ title: "Review quarterly budget", date: localToday() }]);
    await page.goto("/today");

    await page.getByText("Review quarterly budget", { exact: true }).click();
    const detail = page.getByRole("dialog", { name: "Entry details" });
    await expect(detail).toBeVisible();

    const orderedLocators = [
      detail.getByLabel("Title"),
      detail.getByLabel("Body"),
      detail.getByText("Date", { exact: true }),
      detail.getByText("Deadline", { exact: true }),
      detail.getByText("Area", { exact: true }),
      detail.getByText("Tags", { exact: true }),
      detail.getByRole("button", { name: "Mark done" }),
      detail.getByRole("button", { name: /^Re-date/ }),
      detail.getByRole("button", { name: "Waiting", exact: true }),
      detail.getByRole("button", { name: "Someday", exact: true }),
      detail.getByRole("button", { name: "Drop", exact: true }),
      detail.getByRole("button", { name: "Delete" }).first(),
    ];

    const tops: number[] = [];
    for (const locator of orderedLocators) {
      const y = await locator.evaluate((el) => {
        let top = el.getBoundingClientRect().top;
        let parent = el.parentElement;
        while (parent !== null) {
          top += parent.scrollTop;
          parent = parent.parentElement;
        }
        return top;
      });
      tops.push(y);
    }

    // Strict top-to-bottom progression: Title < Body < Date < Deadline < Area < Tags < Mark done < Re-date/Waiting <= Someday/Drop < Delete
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);
    expect(tops[2]).toBeLessThan(tops[3]);
    expect(tops[3]).toBeLessThan(tops[4]);
    expect(tops[4]).toBeLessThan(tops[5]);
    expect(tops[5]).toBeLessThan(tops[6]);
    expect(tops[6]).toBeLessThan(tops[7]);
    expect(Math.abs(tops[7] - tops[8])).toBeLessThan(4);
    expect(tops[8]).toBeLessThan(tops[9]);
    expect(Math.abs(tops[9] - tops[10])).toBeLessThan(4);
    expect(tops[10]).toBeLessThan(tops[11]);
  });
}

for (const { label, width, height } of [
  { label: "desktop drawer", width: 1280, height: 900 },
  { label: "phone full-size", width: 390, height: 844 },
] as const) {
  test(`entry details Re-date stays inside viewport and applies presets on ${label}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signUpToToday(page, { prefix: "detail-redate", name: "Redate Owner" });
    await seedEntries(page, [{ title: "Pay electricity bill", date: localToday() }]);
    await page.goto("/today");

    await page.getByText("Pay electricity bill", { exact: true }).click();
    const detail = page.getByRole("dialog", { name: "Entry details" });
    const reDate = detail.getByRole("button", { name: /^Re-date/ });
    await reDate.scrollIntoViewIfNeeded();
    await reDate.click();

    const options = page.getByRole("group", { name: "Date options" });
    await expect(options).toBeVisible();
    const box = await options.boundingBox();
    expect(box).not.toBeNull();
    if (box === null) {
      throw new Error("Expected Date options popover bounding box");
    }
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);

    // Escape closes only the Re-date popover.
    await page.keyboard.press("Escape");
    await expect(options).toBeHidden();
    await expect(detail).toBeVisible();

    // Outside-click (including the dimmed backdrop on desktop) closes only the Re-date popover.
    await reDate.click();
    await expect(options).toBeVisible();
    await page.mouse.click(40, width >= 768 ? height / 2 : 20);
    await expect(options).toBeHidden();
    await expect(detail).toBeVisible();

    await reDate.click();
    await expect(options).toBeVisible();
    await options.getByRole("button", { name: "Tomorrow" }).click();
    await expect(detail).toHaveCount(0);
    await expect(page.getByRole("status")).toContainText('Updated date for "Pay electricity bill"');
  });
}

test("entry details shows an error alert on failed save while keeping unsaved edits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-error", name: "Error Owner" });
  await seedEntries(page, [{ title: "Submit forms", date: localToday() }]);
  await page.goto("/today");

  let failOnce = true;
  await page.route("**/v1/entries/*", async (route) => {
    if (route.request().method() === "PATCH" && failOnce) {
      failOnce = false;
      await route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        body: JSON.stringify({
          status: 500,
          code: "internal-error",
          title: "Server temporarily unavailable",
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.getByText("Submit forms", { exact: true }).click();
  const detail = page.getByRole("dialog", { name: "Entry details" });
  await detail.getByLabel("Title").fill("Submit tax forms");
  await detail.getByRole("button", { name: "Save" }).click();

  const alert = detail.getByRole("alert");
  await expect(alert).toContainText("Could not save your changes. Please try again.");
  await expect(alert).not.toContainText("Server temporarily unavailable");
  await expect(detail.getByLabel("Title")).toHaveValue("Submit tax forms");

  await detail.getByRole("button", { name: "Save" }).click();
  await expect(detail).toHaveCount(0);
  await expect(page.getByText("Submit tax forms", { exact: true })).toBeVisible();
});

test("open entry lives in the page address, survives refresh, loads off-list entries, and handles unknown ids", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-url", name: "URL Owner" });

  // Capture one entry in Today and one in Inbox via global capture.
  await page.getByLabel("Entry title").fill("Today task");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Today task")).toBeVisible();

  await page.getByRole("button", { name: "New entry" }).click();
  const capture = page.getByRole("dialog", { name: "Add to Today" });
  await capture.getByRole("button", { name: /^Don't add to / }).click();
  await capture.getByLabel("Entry title").fill("Inbox secret");
  await capture.getByLabel("Entry title").press("Enter");
  await expect(capture).toBeHidden();

  // Grab Inbox entry id by opening it in Inbox, then navigate back to Today with ?entry=<id>.
  const mainNav = page.getByRole("navigation", { name: "Main navigation" });
  await openView(mainNav, "Inbox");
  await page.getByText("Inbox secret").click();
  await expect(page).toHaveURL(/\?entry=/);
  const inboxUrl = new URL(page.url());
  const inboxEntryId = inboxUrl.searchParams.get("entry");
  expect(inboxEntryId).toBeTruthy();

  await page.goto(`/today?entry=${inboxEntryId}`);
  const drawer = page.getByRole("dialog", { name: "Entry details" });
  await expect(drawer.getByLabel("Title")).toHaveValue("Inbox secret");

  // Refresh keeps it open.
  await page.reload();
  await expect(drawer.getByLabel("Title")).toHaveValue("Inbox secret");

  // Unknown entry id shows a clear message.
  await page.goto("/today?entry=00000000-0000-0000-0000-000000000000");
  await expect(drawer.getByText(/Entry not found/)).toBeVisible();
  await drawer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
});

test("unsaved edits guard outside click, Escape, Cancel, close button, and Back while clean closes without asking", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-dirty", name: "Dirty Owner" });

  const todayInput = page.getByLabel("Entry title");
  await todayInput.fill("Entry Alpha");
  await todayInput.press("Enter");
  await expect(page.getByText("Entry Alpha")).toBeVisible();

  const drawer = page.getByRole("dialog", { name: "Entry details" });
  const confirm = page.getByRole("dialog", { name: "Unsaved changes" });

  // Without edits, outside click, Escape, Back, Cancel, and close button close without asking.
  await page.getByText("Entry Alpha").click();
  await expect(drawer.getByLabel("Title")).toHaveValue("Entry Alpha");
  await page.mouse.click(40, 450);
  await expect(drawer).toHaveCount(0);
  await expect(confirm).toHaveCount(0);

  await page.getByText("Entry Alpha").click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(confirm).toHaveCount(0);

  await page.getByText("Entry Alpha").click();
  await expect(drawer).toBeVisible();
  await page.goBack();
  await expect(drawer).toHaveCount(0);
  await expect(confirm).toHaveCount(0);

  await page.getByText("Entry Alpha").click();
  await drawer.getByRole("button", { name: "Cancel" }).click();
  await expect(drawer).toHaveCount(0);

  // With edits, outside click, Escape, Close button, Cancel, and Back all ask first.
  await page.getByText("Entry Alpha").click();
  await drawer.getByLabel("Title").fill("Entry Alpha edited");

  // 1. Outside click -> Keep editing preserves edits.
  await page.mouse.click(40, 450);
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(confirm).toBeHidden();
  await expect(drawer.getByLabel("Title")).toHaveValue("Entry Alpha edited");

  // 2. Escape -> Keep editing preserves edits.
  await page.keyboard.press("Escape");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(confirm).toBeHidden();
  await expect(drawer.getByLabel("Title")).toHaveValue("Entry Alpha edited");

  // 3. Close button -> Keep editing preserves edits.
  await drawer.getByRole("button", { name: "Close entry details" }).click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(confirm).toBeHidden();
  await expect(drawer.getByLabel("Title")).toHaveValue("Entry Alpha edited");

  // 4. Cancel -> Keep editing preserves edits.
  await drawer.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(confirm).toBeHidden();
  await expect(drawer.getByLabel("Title")).toHaveValue("Entry Alpha edited");

  // 5. Browser Back -> Discard changes closes the drawer.
  await page.goBack();
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Discard changes" }).click();
  await expect(drawer).toHaveCount(0);
});

test("overlay focus moves in, returns to row on close, and Escape closes only the topmost layer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await signUpToToday(page, { prefix: "detail-focus", name: "Focus Owner" });

  await page.getByLabel("Entry title").fill("Focus target");
  await page.getByLabel("Entry title").press("Enter");
  await expect(page.getByText("Focus target")).toBeVisible();

  const rowTrigger = page.getByRole("button", { name: /^Focus target/ });
  await rowTrigger.click();

  const overlay = page.getByRole("dialog", { name: "Entry details" });
  await expect(overlay).toBeVisible();
  await expect(overlay.getByRole("button", { name: "Close entry details" })).toBeFocused();

  // Dirty the form, press Escape -> opens Unsaved changes modal; Escape closes only the modal.
  await overlay.getByLabel("Title").fill("Focus target edited");
  await page.keyboard.press("Escape");
  const confirm = page.getByRole("dialog", { name: "Unsaved changes" });
  await expect(confirm).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(overlay).toBeVisible();
  await expect(overlay.getByLabel("Title")).toHaveValue("Focus target edited");

  // Discard changes closes the overlay and returns focus to the row trigger.
  await page.keyboard.press("Escape");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Discard changes" }).click();
  await expect(overlay).toBeHidden();
  await expect(rowTrigger).toBeFocused();
});

test("entry details actions save unsaved edits in one request, keep edits on invalid or failed save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-actions", name: "Actions Owner" });
  await seedEntries(page, [{ title: "Initial entry", date: localToday() }]);
  await page.goto("/all");

  const drawer = page.getByRole("dialog", { name: "Entry details" });
  const row = page.getByRole("row");

  // Track PATCH requests so we confirm each action sends exactly one request with all edits.
  const patches: { body: unknown }[] = [];
  await page.route("**/v1/entries/*", async (route) => {
    if (route.request().method() === "PATCH") {
      patches.push({ body: route.request().postDataJSON() });
    }
    await route.continue();
  });

  // Invalid draft (empty Title) saves nothing, shows error, and keeps other edits.
  await page.getByText("Initial entry").click();
  await drawer.getByLabel("Body").fill("Keep this note");
  await drawer.getByLabel("Title").fill("   ");
  await drawer.getByRole("button", { name: "Mark done" }).click();
  await expect(drawer.getByRole("alert")).toContainText("Title is required.");
  await expect(drawer.getByLabel("Body")).toHaveValue("Keep this note");
  expect(patches).toHaveLength(0);

  // Mark done with unsaved edits sends one PATCH with title, body, and status.
  await drawer.getByLabel("Title").fill("Done with edits");
  await drawer.getByRole("button", { name: "Mark done" }).click();
  await expect(drawer).toHaveCount(0);
  expect(patches).toHaveLength(1);
  expect(patches[0]?.body).toMatchObject({
    title: "Done with edits",
    body: "Keep this note",
    status: "done",
  });
  await expect(row.getByRole("cell", { name: "Done", exact: true })).toBeVisible();

  // Reopen with unsaved edits.
  await page.getByRole("button", { name: "Done with edits", exact: true }).click();
  await drawer.getByLabel("Title").fill("Reopened with edits");
  await drawer.getByRole("button", { name: "Reopen" }).click();
  await expect(drawer).toHaveCount(0);
  expect(patches[1]?.body).toMatchObject({ title: "Reopened with edits", status: "open" });

  // Waiting, Someday, Drop, and Re-date each save together with unsaved edits.
  for (const [buttonName, expectedStatus, nextTitle] of [
    ["Waiting", "waiting", "Waiting title"],
    ["Someday", "someday", "Someday title"],
    ["Drop", "dropped", "Dropped title"],
  ] as const) {
    await row.filter({ hasText: /with edits|title/ }).click();
    await drawer.getByLabel("Title").fill(nextTitle);
    await drawer.getByRole("button", { name: buttonName, exact: true }).click();
    await expect(drawer).toHaveCount(0);
    expect(patches.at(-1)?.body).toMatchObject({ title: nextTitle, status: expectedStatus });
  }

  // Re-date with unsaved edits.
  await page.getByRole("button", { name: "Dropped title", exact: true }).click();
  await drawer.getByLabel("Title").fill("Redated title");
  await drawer.getByRole("button", { name: /^Re-date/ }).click();
  await page
    .getByRole("group", { name: "Date options" })
    .getByRole("button", { name: "Tomorrow", exact: true })
    .click();
  await expect(drawer).toHaveCount(0);
  expect(patches.at(-1)?.body).toMatchObject({ title: "Redated title" });

  // Failed save on action keeps unsaved edits.
  await page.route("**/v1/entries/*", async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        body: JSON.stringify({ status: 500, code: "internal-error", title: "Server error" }),
      });
      return;
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Redated title", exact: true }).click();
  await drawer.getByLabel("Title").fill("Unsaved after failure");
  await drawer.getByRole("button", { name: "Waiting", exact: true }).click();
  await expect(drawer.getByRole("alert")).toBeVisible();
  await expect(drawer.getByLabel("Title")).toHaveValue("Unsaved after failure");
});

test("entry details title wraps for English and Thai and Enter does not insert a newline", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-title-wrap", name: "Title Wrap Owner" });
  const thaiTitle = "เรื่องปั๊มน้ำรั่วที่ห้องน้ำชั้นสองต้องเรียกช่างมาตรวจเช็กท่อน้ำและเปลี่ยนวาล์วให้เรียบร้อย";
  await seedEntries(page, [{ title: thaiTitle, date: localToday() }]);
  await page.goto("/today");

  await page.getByText(thaiTitle).click();
  const drawer = page.getByRole("dialog", { name: "Entry details" });
  const titleField = drawer.getByLabel("Title");
  await expect(titleField).toBeVisible();

  const thaiBox = await titleField.boundingBox();
  expect(thaiBox?.height ?? 0).toBeGreaterThan(44);

  // Pressing Enter in Title must not insert a newline.
  await titleField.press("End");
  await titleField.press("Enter");
  await expect(titleField).toHaveValue(thaiTitle);

  const englishTitle =
    "Coordinate with the building manager about replacing the hallway lighting fixtures before Friday";
  await titleField.fill(englishTitle);
  const englishBox = await titleField.boundingBox();
  expect(englishBox?.height ?? 0).toBeGreaterThan(44);
  await titleField.press("Enter");
  await expect(titleField).toHaveValue(englishTitle);
});

test("entry details actions stay reachable above the footer and active action shows its tint", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await signUpToToday(page, { prefix: "detail-scroll-actions", name: "Scroll Actions Owner" });
  await seedEntries(page, [{ title: "Long panel entry", status: "waiting" }]);
  await page.goto("/all");

  await page.getByText("Long panel entry").click();
  const drawer = page.getByRole("dialog", { name: "Entry details" });
  const waitingButton = drawer.getByRole("button", { name: "Waiting", exact: true });
  const somedayButton = drawer.getByRole("button", { name: "Someday", exact: true });
  const saveButton = drawer.getByRole("button", { name: "Save" });

  // Active Waiting button uses tint, distinct from inactive Someday button.
  await expect(waitingButton).toHaveAttribute("aria-pressed", "true");
  const waitingBg = await waitingButton.evaluate((el) => getComputedStyle(el).backgroundColor);
  const somedayBg = await somedayButton.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(waitingBg).not.toBe(somedayBg);

  // Scroll Drop clear of the sticky footer.
  const dropButton = drawer.getByRole("button", { name: "Drop", exact: true });
  await dropButton.scrollIntoViewIfNeeded();
  const dropBox = await dropButton.boundingBox();
  const saveBox = await saveButton.boundingBox();
  expect(dropBox).not.toBeNull();
  expect(saveBox).not.toBeNull();
  if (dropBox !== null && saveBox !== null) {
    expect(dropBox.y + dropBox.height).toBeLessThanOrEqual(saveBox.y);
  }
});

test("reopening details at once keeps focus in them", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-reopen", name: "Detail Reopen" });
  await seedEntries(page, [{ title: "Water plants", date: localToday() }]);
  await page.goto("/today");
  const row = page.getByRole("button", { name: "Water plants", exact: true });
  const detail = page.getByRole("dialog", { name: "Entry details" });
  await row.click();
  await expect(detail.getByLabel("Title")).toBeVisible();

  // Closing returns focus to the row in the next frame; slow frames let the reopening come first.
  await page.evaluate(() => {
    window.requestAnimationFrame = (callback) =>
      window.setTimeout(() => callback(performance.now()), 500);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await detail.getByRole("button", { name: "Close entry details" }).click();
  await expect(detail).toHaveCount(0);
  await row.press("Enter");
  await detail.getByLabel("Title").focus();
  await page.waitForTimeout(700);
  await expect(detail.getByLabel("Title")).toBeFocused();
});

test("opening and closing details keeps the place in a long list", async ({ page }) => {
  await signUpToToday(page, { prefix: "detail-scroll", name: "Detail Scroll Owner" });
  await seedEntries(
    page,
    Array.from({ length: 50 }, (_, index) => ({ title: `Errand ${index + 1}` })),
  );
  const scrollY = () => page.evaluate(() => window.scrollY);

  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/inbox");
    const row = page.getByRole("main").getByText("Errand 20", { exact: true });
    await row.scrollIntoViewIfNeeded();
    const start = await scrollY();
    expect(start).toBeGreaterThan(300);

    await row.click();
    const close = page.getByRole("button", { name: "Close entry details" });
    await expect(close).toBeVisible();
    expect(await scrollY()).toBe(start);

    await close.click();
    await expect(close).toHaveCount(0);
    await expect(row).toBeInViewport();

    await page.goBack();
    await expect(close).toBeVisible();
    await expect(row).toBeInViewport();
  }
});

test("Type and Area Select pickers update entry, honor Area label, and disable while saving", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signUpToToday(page, { prefix: "detail-select", name: "Select Owner" });
  await seedEntries(page, [{ title: "Team sync", date: localToday() }]);
  await page.goto("/today");

  await page.getByText("Team sync", { exact: true }).click();
  const detail = page.getByRole("dialog", { name: "Entry details" });
  await expect(detail).toBeVisible();

  const typeTrigger = detail.getByLabel("Type", { exact: true });
  const areaTrigger = detail.getByLabel("Area", { exact: true });
  await expect(typeTrigger).toHaveRole("combobox");
  await expect(areaTrigger).toHaveRole("combobox");
  await expect(typeTrigger).toHaveText("Task");

  // Clicking the Area label opens the Area Select listbox.
  await detail.getByText("Area", { exact: true }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();

  await chooseOption(typeTrigger, "Event");
  await chooseOption(areaTrigger, "Work");
  await expect(typeTrigger).toHaveText("Event");
  await expect(areaTrigger).toHaveText("Work");

  // Delay PATCH so pending disabled state on both triggers can be observed.
  let releaseSave!: () => void;
  const saveBlocked = new Promise<void>((resolve) => {
    releaseSave = resolve;
  });
  await page.route("**/v1/entries/*", async (route) => {
    if (route.request().method() === "PATCH") {
      await saveBlocked;
    }
    await route.continue();
  });

  await detail.getByRole("button", { name: "Save" }).click();
  await expect(typeTrigger).toBeDisabled();
  await expect(areaTrigger).toBeDisabled();
  releaseSave();
  await expect(detail).toHaveCount(0);

  await page.reload();
  await page.getByText("Team sync", { exact: true }).click();
  await expect(detail.getByLabel("Type", { exact: true })).toHaveText("Event");
  await expect(detail.getByLabel("Area", { exact: true })).toHaveText("Work");
});

test("Select Escape and outside-click close only the popup across desktop, tablet, and phone layouts", async ({
  page,
}) => {
  await signUpToToday(page, { prefix: "detail-select-iso", name: "Isolation Owner" });
  await seedEntries(page, [{ title: "Pack bags", date: localToday() }]);

  const layouts = [
    { width: 1280, height: 900 },
    { width: 768, height: 900 },
    { width: 390, height: 844 },
  ];

  for (const layout of layouts) {
    await page.setViewportSize({ width: layout.width, height: layout.height });
    await page.goto("/today");
    await page.getByText("Pack bags", { exact: true }).click();

    const detail = page.getByRole("dialog", { name: "Entry details" });
    await expect(detail).toBeVisible();

    const titleField = detail.getByLabel("Title");
    await titleField.fill(`Unsaved ${layout.width}`);

    // Escape closes only the open Type listbox without closing Entry details or opening Unsaved changes.
    await detail.getByLabel("Type", { exact: true }).click();
    const listbox = page.getByRole("listbox");
    await expect(listbox).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(listbox).toBeHidden();
    await expect(detail).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toHaveCount(0);
    await expect(titleField).toHaveValue(`Unsaved ${layout.width}`);

    // Outside-click closes only the open Area listbox without closing Entry details.
    await detail.getByLabel("Area", { exact: true }).click();
    await expect(listbox).toBeVisible();
    await page.mouse.click(layout.width - 20, layout.height - 20);
    await expect(listbox).toBeHidden();
    await expect(detail).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toHaveCount(0);
    await expect(titleField).toHaveValue(`Unsaved ${layout.width}`);

    // On desktop and tablet drawers, clicking the dimmed backdrop outside the panel closes only the popup.
    if (layout.width >= 768) {
      await detail.getByLabel("Area", { exact: true }).click();
      await expect(listbox).toBeVisible();
      await page.mouse.click(40, layout.height / 2);
      await expect(listbox).toBeHidden();
      await expect(detail).toBeVisible();
      await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toHaveCount(0);
    }

    // Discard unsaved edits before moving to the next layout.
    await detail.getByRole("button", { name: "Close entry details" }).click();
    const confirm = page.getByRole("dialog", { name: "Unsaved changes" });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Discard changes" }).click();
    await expect(detail).toHaveCount(0);
  }
});
