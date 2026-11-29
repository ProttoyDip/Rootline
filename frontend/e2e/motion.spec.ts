import { expect, test, type Page } from "@playwright/test";

/** Motion rules from the master design: crisis screens are still; pause and reduced motion stop everything. */
const PASSWORD = process.env.E2E_PASSWORD ?? "";

async function login(page: Page) {
  await page.goto("/en/login");
  await page.locator("#email").fill("amina@demo.rootline.test");
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button[type=submit]").click();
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

test("the bar turns solid past the hero", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator(".landing-nav")).not.toHaveAttribute("data-solid", "");
  await page.locator("#why-h").scrollIntoViewIfNeeded();
  await expect(page.locator(".landing-nav")).toHaveAttribute("data-solid", "");
});

// The landing page is light while the system is dark, unless the reader picks dark: the light must follow the page.
for (const [name, stored, tone] of [["a dark system", null, "light"], ["the dark theme picked", "dark", "dark"]] as const) {
  test(`landing light with ${name} uses ${tone} colours`, async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark" });
    if (stored) await ctx.addInitScript((v) => localStorage.setItem("theme", v), stored);
    const page = await ctx.newPage();
    await page.goto("/en");
    const lights = page.locator("section:not(.dyed-band) [data-world]");
    await expect.poll(() => lights.first().getAttribute("data-tone")).toBe(tone);
    expect(await lights.evaluateAll((els, v) => els.every((x) => x.getAttribute("data-tone") === v), tone)).toBe(true);
    await ctx.close();
  });
}

test("the language menu opens, is readable, works by keyboard and closes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en");
  const button = page.locator(".landing-nav .lang-menu button[aria-haspopup]").first();
  await button.click();
  const list = page.getByRole("menu");
  await expect(list).toHaveCSS("background-color", "rgb(16, 24, 32)");
  await expect(list).toHaveCSS("color", "rgb(225, 224, 204)");
  await expect(page.getByRole("menuitemradio", { name: "English" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es$/);
});

test("evidence figures count once, never move the words around them, and end true", async ({ page }) => {
  await page.goto("/en");
  const section = page.locator("section[aria-labelledby=why-h]");
  const widths = () => section.locator("p b").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
  const figures = () => section.locator("p b span span[aria-hidden]").allInnerTexts();
  const before = await widths();
  await section.locator("p").last().scrollIntoViewIfNeeded(); // a figure counts when it is seen
  await page.waitForTimeout(900);
  expect(await widths()).toEqual(before);
  await expect.poll(figures).toEqual(["63%", "32%", "50,000", "26%"]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await section.locator("p").last().scrollIntoViewIfNeeded();
  expect(await figures()).toEqual(["63%", "32%", "50,000", "26%"]); // no replay
});

const mediaWidth = (page: Page) => page.getByTestId("expand-media").evaluate((el) => el.getBoundingClientRect().width);

test("the media grows with the reader's own scrolling, which is never blocked", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en");
  const section = page.locator(".scroll-expand");
  const top = await section.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await page.evaluate((y) => window.scrollTo(0, y), top);
  await page.waitForTimeout(400);
  const small = await mediaWidth(page);
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.move(700, 450);
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(60); }
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 800);
  await expect.poll(() => mediaWidth(page)).toBeGreaterThan(small * 2);
});

test("reduced motion: the media is already full and nothing is pinned", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/en");
  await expect(page.locator(".scroll-expand")).not.toHaveAttribute("data-live", "");
  await expect(page.locator(".scroll-expand h2")).toHaveText("Far from home, not alone.");
  expect(await mediaWidth(page)).toBeGreaterThan(1000);
  await ctx.close();
});

test("the sign-in screens: password can be shown, Google says it is not set up, back works", async ({ page }) => {
  await page.goto("/en/login");
  const password = page.locator("#password");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
  await expect(page.getByText("Google sign-in is not set up yet.")).toBeVisible();
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/en\/login$/);
});

test("the toolbar: 208 by 48 as the original, label follows keyboard focus, shortcuts never steal typing", async ({ page }) => {
  await page.goto("/en/toolbar-demo");
  const pill = page.locator("button", { hasText: "Comment" }).locator("..");
  const box = await pill.boundingBox();
  expect([Math.round(box!.width), Math.round(box!.height)]).toEqual([208, 48]);
  await login(page);
  await page.goto("/en/ask");
  const dock = page.getByRole("navigation", { name: "Main" });
  await expect(dock.getByRole("button")).toHaveCount(5);
  await dock.getByRole("button", { name: "Privacy" }).focus();
  await expect.poll(() => dock.locator("[aria-hidden] > div.flex").first().evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.9);
  await page.locator("textarea").first().click();
  await page.keyboard.type("a c");
  await expect(page).toHaveURL(/\/en\/ask$/);
  await page.locator("h1").click();
  await page.keyboard.press("Control+k");
  await expect(page).toHaveURL(/\/en\/more$/);
  await expect(page.getByRole("link", { name: "Scan notice" })).toBeVisible();
});

test("signed-in screens are alive, and Pause motion stills them", async ({ page }) => {
  await login(page);
  await page.goto("/en/documents");
  const blob = page.locator(".app-aurora span").first();
  const moving = () => blob.evaluate((el) => el.getAnimations().length);
  await expect.poll(moving).toBeGreaterThan(0);
  // running is not enough: it has to be seen, so hiding it must change the pixels
  const corner = () => page.screenshot({ clip: { x: 0, y: 120, width: 200, height: 200 }, animations: "disabled" });
  const shown = await corner();
  await page.locator(".app-aurora").evaluate((el) => (el.style.display = "none"));
  expect((await corner()).equals(shown)).toBe(false);
  await page.locator(".app-aurora").evaluate((el) => (el.style.display = ""));
  await page.getByRole("button", { name: "Pause motion" }).click();
  await expect.poll(moving).toBe(0);
  await page.getByRole("button", { name: "Play motion" }).click();
  await page.goto("/en/emergency");
  await expect(page.locator(".app-aurora")).toHaveCount(0);
});

test("a phone gets the effects too: live light, sign-in art, the drifting background", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto("/en");
  await page.locator("[data-world]").first().scrollIntoViewIfNeeded();
  await expect(page.locator("[data-world=live]").first()).toBeAttached({ timeout: 10_000 });
  await page.goto("/en/login");
  await expect(page.locator("aside img")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await login(page);
  await page.goto("/en/documents");
  await expect.poll(() => page.locator(".app-aurora span").first().evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
  await ctx.close();
});
