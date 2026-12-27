import { expect, test } from "@playwright/test";
import { signUpToToday } from "./helpers.ts";

test("the browser finds the app installable, with its own icons and no service worker", async ({
  page,
}) => {
  await page.goto("/sign-in");
  const cdp = await page.context().newCDPSession(page);

  const { errors, data } = await cdp.send("Page.getAppManifest");
  expect(errors).toEqual([]);
  expect(JSON.parse(data ?? "{}")).toMatchObject({
    name: "Housekeeping",
    start_url: "/today",
    display: "standalone",
    // The light --background; a manifest cannot hold a dark one.
    theme_color: "#ffffff",
    background_color: "#ffffff",
  });

  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  // Playwright contexts are always incognito, where Chromium refuses every install.
  const errorIds = installabilityErrors.map((error) => error.errorId);
  expect(errorIds.filter((id) => id !== "in-incognito")).toEqual([]);

  const workers = await page.evaluate(() => navigator.serviceWorker.getRegistrations());
  expect(workers).toHaveLength(0);
});

test("browser colours match the page background in light and dark", async ({ page }) => {
  await page.goto("/sign-in");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    const colours = await page.evaluate(() => {
      function toPixel(colour: string) {
        const context = document.createElement("canvas").getContext("2d");
        if (!context) {
          throw new Error("No canvas context");
        }
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
      }
      const meta = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].find(
        (node) => matchMedia(node.media).matches,
      );
      return {
        browser: meta ? toPixel(meta.content) : null,
        page: toPixel(getComputedStyle(document.body).backgroundColor),
      };
    });
    expect(colours.browser, colorScheme).toEqual(colours.page);
  }
});

test("controls stay inside the phone's safe areas", async ({ page }) => {
  const insets = { top: 40, bottom: 34, left: 30, right: 30 };
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpToToday(page, { prefix: "install" });
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /viewport-fit=cover/,
  );
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });

  async function expectAllInside(label: string) {
    const outside = await page.evaluate((safe) => {
      const root = document.querySelector("dialog[open]") ?? document;
      return [...root.querySelectorAll("h1, h2, a, button, input, select, textarea")]
        .filter((node) => {
          const box = node.getBoundingClientRect();
          const visible = box.width > 0 && box.bottom > 0 && box.top < innerHeight;
          return (
            visible &&
            (box.top < safe.top ||
              box.left < safe.left ||
              box.right > innerWidth - safe.right ||
              box.bottom > innerHeight - safe.bottom)
          );
        })
        .map((node) => node.getAttribute("aria-label") ?? node.textContent);
    }, insets);
    expect(outside, label).toEqual([]);
  }

  await expectAllInside("phone page");
  await page.getByRole("button", { name: "More" }).click();
  await expectAllInside("More sheet");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Capture entry" }).click();
  await expectAllInside("capture sheet");
  await page.keyboard.press("Escape");

  await page.getByLabel("Entry title").fill("Water the plants");
  await page.getByLabel("Entry title").press("Enter");
  await page.getByText("Water the plants").click();
  const detail = page.getByRole("dialog", { name: "Entry details" });
  async function scrollDetail(top: number) {
    await detail.evaluate((node, y) => node.firstElementChild?.scrollTo(0, y), top);
  }
  async function expectSaveInside(viewportHeight: number) {
    await scrollDetail(10_000);
    const save = await detail.getByRole("button", { name: "Save" }).boundingBox();
    expect(save && save.y + save.height).toBeLessThanOrEqual(viewportHeight - insets.bottom);
  }
  await expectSaveInside(844);

  // A phone on its side gets the desktop layout.
  await page.setViewportSize({ width: 844, height: 390 });
  await scrollDetail(0);
  const close = await detail.getByRole("button", { name: "Close entry details" }).boundingBox();
  expect(close?.y).toBeGreaterThanOrEqual(insets.top);
  await expectSaveInside(390);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 844, height: 900 });
  await expectAllInside("landscape page");
});
