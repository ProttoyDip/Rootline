import { expect, test, type Page } from "@playwright/test";

/** Motion rules from the master design: crisis screens are still; pause and reduced motion stop everything. */
const PASSWORD = process.env.E2E_PASSWORD ?? "";

async function login(page: Page) {
  await page.goto("/en/login");
  await page.locator("#email").fill("amina@demo.rootline.test");
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button").click();
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
}

const animations = (page: Page) => page.evaluate(() => document.getAnimations().length);

for (const path of ["emergency", "encounter", "family", "safe"]) {
  test(`the ${path} screen has zero animations`, async ({ page }) => {
    await login(page);
    await page.goto(`/en/${path}`);
    expect(await animations(page)).toBe(0); // including while it loads
    await page.waitForLoadState("networkidle");
    expect(await animations(page)).toBe(0);
    await expect(page.locator("canvas")).toHaveCount(0);
  });
}
