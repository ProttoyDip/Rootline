import { test, type BrowserContextOptions, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

/**
 * Review screenshots for the master design (not a test of behaviour). Runs only when REVIEW_SHOTS=1:
 * REVIEW_SHOTS=1 E2E_PASSWORD=... npx playwright test review
 */
const OUT = "../docs/design/review/master-design";
const PASSWORD = process.env.E2E_PASSWORD ?? "";
const SCREENS: [name: string, path: string, who: string | null][] = [
  ["landing", "", null], ["home", "home", "amina"], ["scan", "scan", "amina"], ["documents", "documents", "amina"],
  ["scam-verdict", "scam", "amina"], ["preflight", "preflight", "amina"], ["queue", "pro", "grace"],
  ["employer", "employer", "jordan"], ["ask", "ask", "amina"], ["emergency", "emergency", "amina"],
];

async function shoot(page: Page, name: string, path: string, locale: string, file: string) {
  await page.goto(`/${locale}/${path}`);
  await page.waitForLoadState("networkidle");
  if (name === "scam-verdict") {
    await page.locator("main textarea").first().fill("This is ICE on WhatsApp. Pay $900 by Zelle today or you will be deported.");
    await page.locator("main form button").last().click();
    await page.waitForLoadState("networkidle");
  }
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${file}.jpg`, type: "jpeg", quality: 55, fullPage: true });
}

test.skip(!process.env.REVIEW_SHOTS, "review screenshots are opt-in");
mkdirSync(OUT, { recursive: true });

for (const [name, path, who] of SCREENS) {
  test(`review ${name}`, async ({ browser }) => {
    test.setTimeout(420_000);
    let state: BrowserContextOptions["storageState"];
    if (who) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto("/en/login");
      await page.locator("#email").fill(`${who}@demo.rootline.test`);
      await page.locator("#password").fill(PASSWORD);
      await page.locator("form button[type=submit]").click();
      await page.waitForURL((u) => !u.pathname.endsWith("/login"));
      state = await ctx.storageState();
      await ctx.close();
    }
    for (const locale of ["en", "ar"]) {
      for (const [w, h] of [[390, 844], [1440, 900]]) {
        for (const colorScheme of ["light", "dark"] as const) {
          for (const motion of ["motion", "paused"]) {
            const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme, storageState: state });
            // The landing page is light unless the reader picks dark, so pick it; set the pause switch both ways.
            await ctx.addInitScript(([theme, paused]) => {
              localStorage.setItem("theme", theme);
              localStorage.setItem("rootline-pause-motion", paused);
            }, [colorScheme, motion === "paused" ? "1" : "0"]);
            await shoot(await ctx.newPage(), name, path, locale, `${name}-${locale}-${w}-${colorScheme}-${motion}`);
            await ctx.close();
          }
        }
      }
    }
  });
}
