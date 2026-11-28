import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

/** Landing page checks (PROMPT_landing_motion.md, section 6). Also captures the still frame and review screenshots. */
const REVIEW = "../docs/design/review";
mkdirSync(REVIEW, { recursive: true });

const canvasData = (page: Page) => page.locator("[data-testid=crowd-band] canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());

async function crowdDrawn(page: Page) {
  await page.locator("[data-testid=crowd-band] canvas").waitFor();
  await page.getByTestId("crowd-band").scrollIntoViewIfNeeded(); // it draws only on screen
  await page.waitForTimeout(1500); // sprite decode + first frames
}

test("the h1 is in the server HTML, before any canvas", async ({ page }) => {
  const html = await (await page.request.get("/en")).text();
  expect(html.indexOf("Your dates, your papers and your people")).toBeGreaterThan(-1);
  expect(html.indexOf("<canvas")).toBe(-1); // the crowd loads on the client, after the text
});

test("Pause stops drawing, and the still frame is captured from it", async ({ page }) => {
  await page.goto("/en");
  await crowdDrawn(page);
  const moving = await canvasData(page);
  await page.waitForTimeout(500);
  expect(await canvasData(page)).not.toBe(moving); // it really moves when playing
  await page.getByTestId("crowd-band").getByRole("button", { name: "Pause motion" }).click();
  await page.waitForTimeout(300);
  const a = await canvasData(page);
  await page.waitForTimeout(500);
  expect(await canvasData(page)).toBe(a);
  await expect(page.getByTestId("crowd-band").getByRole("button", { name: "Play motion" })).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(600);
  await page.locator("[data-testid=crowd-band] canvas").screenshot({ path: "public/images/peeps/crowd-still.png", omitBackground: true });
});

test("reduced motion shows a still frame", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/en");
  await crowdDrawn(page);
  const a = await canvasData(page);
  await page.waitForTimeout(600);
  expect(await canvasData(page)).toBe(a);
  await ctx.close();
});

test("each door takes keyboard focus with a visible ring and its plain label as the name", async ({ page }) => {
  await page.goto("/en");
  for (const name of ["For families", "For legal teams and nonprofits", "For employers"]) {
    const door = page.getByRole("link", { name, exact: true });
    await door.focus();
    await expect(door).toBeFocused();
    expect(await door.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    expect(await door.getAttribute("aria-describedby")).toBeTruthy();
    expect((await door.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("Arabic landing is right-to-left with the pause button on the left", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const box = await page.getByTestId("crowd-band").getByRole("button").boundingBox();
  expect(box!.x).toBeLessThan(page.viewportSize()!.width / 2);
});

test("Bangla and Arabic door labels are not clipped at 390px", async ({ page }) => {
  for (const loc of ["bn", "ar"]) {
    await page.goto(`/${loc}`);
    const clipped = await page.locator(".roll > span").evaluateAll((els) =>
      // The incoming copy sits below the visible one by design, so only sideways overflow means a cut-off label.
      els.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
    expect(clipped).toBe(0);
    await page.screenshot({ path: `${REVIEW}/landing-doors-${loc}-390.png`, fullPage: true });
  }
});

for (const scheme of ["light", "dark"] as const) {
  for (const loc of ["en", "ar"]) {
    for (const width of [390, 1440]) {
      test(`screenshot ${loc} ${scheme} ${width}`, async ({ browser }) => {
        const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height: width === 390 ? 844 : 900 } });
        const page = await ctx.newPage();
        await page.goto(`/${loc}`);
        await page.getByTestId("crowd-band").getByRole("button").click();
        await page.waitForTimeout(1500);
        await page.screenshot({ path: `${REVIEW}/landing-${loc}-${scheme}-${width}.png`, fullPage: true });
        await ctx.close();
      });
    }
  }
}
