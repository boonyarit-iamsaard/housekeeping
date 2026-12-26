import { resolve } from "node:path";
import { demoAccountEmail, demoAccountPassword } from "@housekeeping/database/demo-account";
import { expect, test } from "@playwright/test";

// Screenshots for a visual check, not a test: `pnpm test:e2e:shot` with these set.
// No leading slash: Git Bash would rewrite "/today" into a Windows path.
const routes = process.env.SHOT_ROUTES?.split(",").filter(Boolean) ?? [];
const widths = (process.env.SHOT_WIDTHS ?? "390,768,1280").split(",").map(Number);
// Outside test-results, which Playwright empties on every run, so "before" shots survive.
const directory = process.env.SHOT_DIR ?? "shots";
// `SHOT_OPEN="New entry"` also shoots each route with the button of that name open.
const openName = process.env.SHOT_OPEN;

test("shot", async ({ page }) => {
  test.skip(routes.length === 0, "Runs only when SHOT_ROUTES is set");
  test.setTimeout(180_000);

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(demoAccountEmail);
  await page.getByLabel("Password").fill(demoAccountPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today$/);

  for (const route of routes) {
    const name = route.replace(/[^\w-]+/g, "-");
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/${route}`);
        await page.waitForLoadState("networkidle");
        const path = resolve(directory, `${name}-${width}-${scheme}.png`);
        await page.screenshot({ path, fullPage: true });
        console.log(path);

        if (openName === undefined) {
          continue;
        }
        // Role queries skip hidden buttons, so a button shown at one width only is shot there.
        const opener = page.getByRole("button", { name: openName }).first();
        if ((await opener.count()) > 0) {
          await opener.click();
          const openPath = path.replace(/\.png$/, "-open.png");
          await page.screenshot({ path: openPath });
          console.log(openPath);
        }
      }
    }
  }
});
