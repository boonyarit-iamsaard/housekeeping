import { existsSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { demoAccountEmail, demoAccountPassword } from "@housekeeping/database/demo-account";
import { expect, test } from "@playwright/test";

// Screenshots for a visual check, not a test: `pnpm test:e2e:shot` with these set.
// No leading slash: Git Bash would rewrite "/today" into a Windows path.
const routes = process.env.SHOT_ROUTES?.split(",").filter(Boolean) ?? [];
const widths = (process.env.SHOT_WIDTHS ?? "390,768,1280").split(",").map(Number);
// Outside test-results, which Playwright empties on every run, so "before" shots survive.
const directory = resolve(process.env.SHOT_DIR ?? "shots");
const beforeDirectory = resolve("shots/before");
// `SHOT_OPEN="New entry"` also shoots each route with the button of that name open.
const openName = process.env.SHOT_OPEN;

/** One page of a route's shots, each beside the "before" shot of the same name, if any exist. */
function comparisonPage(paths: readonly string[]): string | undefined {
  const pairs = paths
    .map((after) => ({ before: resolve(beforeDirectory, basename(after)), after }))
    .filter(({ before }) => directory !== beforeDirectory && existsSync(before));
  if (pairs.length === 0) {
    return undefined;
  }
  const image = (path: string) =>
    `<img src="data:image/png;base64,${readFileSync(path).toString("base64")}">`;
  const rows = pairs.map(
    ({ before, after }) =>
      `<h2>${basename(after)}: before, after</h2><div>${image(before)}${image(after)}</div>`,
  );
  return `<style>body{font:14px sans-serif;background:#888}div{display:flex;gap:16px;align-items:start}img{max-width:calc(50% - 8px)}</style>${rows.join("")}`;
}

test("shot", async ({ context, page }) => {
  test.skip(routes.length === 0, "Runs only when SHOT_ROUTES is set");
  test.setTimeout(180_000);

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(demoAccountEmail);
  await page.getByLabel("Password").fill(demoAccountPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today$/);

  // Signed-out pages go last, because a signed-in visitor is sent from them to Today.
  const signedOut = routes.filter((route) => route.startsWith("sign-"));
  const signedIn = routes.filter((route) => !signedOut.includes(route));
  for (const route of [...signedIn, ...signedOut]) {
    if (signedOut.includes(route)) {
      await context.clearCookies();
    }
    const name = route.replace(/[^\w-]+/g, "-");
    const paths: string[] = [];
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/${route}`);
        await page.waitForLoadState("networkidle");
        const path = resolve(directory, `${name}-${width}-${scheme}.png`);
        await page.screenshot({ path, fullPage: true });
        paths.push(path);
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
          paths.push(openPath);
          console.log(openPath);
        }
      }
    }

    const comparison = comparisonPage(paths);
    if (comparison !== undefined) {
      const sheet = await context.newPage();
      await sheet.setViewportSize({ width: 1600, height: 900 });
      await sheet.setContent(comparison);
      const path = resolve(directory, `${name}-compare.png`);
      await sheet.screenshot({ path, fullPage: true });
      await sheet.close();
      console.log(path);
    }
  }
});
