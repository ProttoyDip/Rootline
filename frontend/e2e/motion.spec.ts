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

test("Pause motion stops the marquee, the story stage and the light, and survives a reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en");
  await expect(page.locator("html")).toHaveClass(/motion-ok/);
  await expect(page.locator(".story-stage")).toBeVisible();
  await page.locator("footer").getByRole("button", { name: "Pause motion" }).click();
  for (let round = 0; round < 2; round++) {
    await expect(page.locator("html")).not.toHaveClass(/motion-ok/);
    await expect(page.locator(".story-stage")).toBeHidden();
    await expect(page.locator("[data-world] canvas")).toHaveCount(0);
    expect(await page.locator(".marquee-track").first().evaluate((el) => el.getAnimations().length)).toBe(0);
    await page.reload();
  }
});

test("reduced motion: no pinned stage, no light, the finished notice", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/en");
  await expect(page.locator(".story-stage")).toBeHidden();
  await expect(page.locator(".story-inline").first()).toBeVisible();
  await expect(page.locator("[data-world] canvas")).toHaveCount(0);
  await expect(page.getByText("Reviewed by an accredited representative")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause motion" })).toHaveCount(0); // nothing left to pause
  await ctx.close();
});

test("the lens toggle works with the keyboard and shows what needs a check", async ({ page }) => {
  await page.goto("/en");
  const toggle = page.getByRole("button", { name: "Show what Rootline reads" });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".lens-twin").getByText("Needs check")).toBeVisible(); // the 0.5 field
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("a door label that wraps on a phone never shows its spare copy", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  const door = page.locator("#door-legal-desc").locator("xpath=preceding-sibling::a");
  await door.scrollIntoViewIfNeeded();
  expect(await door.locator(".roll-in").evaluateAll((els) => els.every((e) => getComputedStyle(e).opacity === "0"))).toBe(true);
});

// The landing page is light while the system is dark, unless the reader picks dark: the light must follow the page.
for (const [name, stored, tone] of [["a dark system", null, "light"], ["the dark theme picked", "dark", "dark"]] as const) {
  test(`landing light with ${name} uses ${tone} colours`, async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark" });
    if (stored) await ctx.addInitScript((t) => localStorage.setItem("theme", t), stored);
    const page = await ctx.newPage();
    await page.goto("/en");
    const lights = page.locator("[data-world]:not(.dyed-band [data-world])");
    await expect.poll(() => lights.first().getAttribute("data-tone")).toBe(tone);
    // every light but the dark band's own, which is one colour in both themes
    expect(await page.locator("section:not(.dyed-band) [data-world]").evaluateAll((els, t) => els.every((e) => e.getAttribute("data-tone") === t), tone)).toBe(true);
    await ctx.close();
  });
}
