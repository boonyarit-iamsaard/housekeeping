import { expect, test } from "@playwright/test";
import { localToday, seedEntries, signUpToToday } from "./helpers.ts";

test("English and Thai text use the app's own fonts, with no request to another host", async ({
  page,
}) => {
  const fontUrls: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") {
      fontUrls.push(request.url());
    }
  });
  await signUpToToday(page, { prefix: "fonts" });
  const title = "Pay ค่าน้ำ before Friday";
  await seedEntries(page, [{ title, date: localToday() }]);
  await page.reload();
  await expect(page.getByText(title)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: "[data-entry-trigger]",
  });
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });

  // Two fonts, one per script, and neither from the computer.
  expect(fonts.map((font) => font.isCustomFont)).toEqual([true, true]);
  expect(fontUrls.length).toBeGreaterThan(0);
  const appOrigin = new URL(page.url()).origin;
  expect(fontUrls.filter((url) => new URL(url).origin !== appOrigin)).toEqual([]);
});
