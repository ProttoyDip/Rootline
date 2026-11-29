import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** The video hero: readable without JavaScript, still when motion is off, mirrored in Arabic. */
const HAS_VIDEO = existsSync("public/hero/alone-720.mp4") || existsSync("public/hero/alone-1080.mp4");
const heroAnimations = () => document.querySelector(".video-hero")!.getAnimations({ subtree: true }).length;

test("without JavaScript the hero is fully readable over the poster", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1, name: /Rootline/ })).toBeVisible();
  await expect(page.locator(".video-hero p")).toHaveText(/Far from home, you are not alone\./);
  await expect(page.locator(".video-hero p")).toHaveCSS("opacity", "0.9"); // its resting style, not a start state
  await expect(page.getByRole("link", { name: "Get started" }).first()).toBeVisible();
  await expect(page.locator(".video-hero img")).toHaveAttribute("fetchpriority", "high");
  await ctx.close();
});

for (const mode of ["reduced motion", "Pause motion"]) {
  test(`${mode}: no word animation and no video playback`, async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: mode === "reduced motion" ? "reduce" : "no-preference" });
    if (mode === "Pause motion") await ctx.addInitScript(() => localStorage.setItem("rootline-pause-motion", "1"));
    const page = await ctx.newPage();
    await page.goto("/en");
    await page.waitForTimeout(800);
    expect(await page.evaluate(heroAnimations)).toBe(0);
    if (HAS_VIDEO) expect(await page.getByTestId("hero-video").evaluate((v: HTMLVideoElement) => v.paused && !v.src)).toBe(true);
    await ctx.close();
  });
}

test("with motion allowed the words rise once and settle", async ({ page }) => {
  await page.goto("/en");
  const running = () => page.evaluate(() => document.querySelector(".video-hero")!.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length);
  expect(await running()).toBeGreaterThan(0);
  await expect.poll(running, { timeout: 8000 }).toBe(0);
});

test("the video plays on screen, stops off screen, and the button pauses the whole site", async ({ page }) => {
  test.skip(!HAS_VIDEO, "no video in public/hero yet: the poster is the hero");
  await page.goto("/en");
  const video = page.getByTestId("hero-video");
  const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
  await expect.poll(paused).toBe(false);
  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect.poll(paused).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(paused).toBe(false);
  await page.locator(".video-hero").getByRole("button", { name: "Pause video" }).click();
  await expect.poll(paused).toBe(true);
  await expect(page.locator("html")).not.toHaveClass(/motion-ok/);
});

test("Arabic: the page mirrors, the brand word stays left to right", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#hero-h > span").first()).toHaveAttribute("dir", "ltr");
  await page.setViewportSize({ width: 1440, height: 900 });
  const first = await page.locator(".landing-nav header li, .landing-nav li").first().boundingBox();
  const second = await page.locator(".landing-nav li").nth(1).boundingBox();
  expect(first!.x).toBeGreaterThan(second!.x); // reads from the right
  const arrow = page.locator(".video-hero .hero-cta svg").first();
  expect(await arrow.evaluate((el) => getComputedStyle(el).transform)).toContain("-1");
});

test("on a phone the menu opens, holds the links and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  const menu = page.locator("#landing-menu");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(menu.getByRole("link", { name: "Legal teams" })).toBeVisible();
  await menu.getByRole("link", { name: "How it works" }).click();
  await expect(menu).toBeHidden();
});

test("the bar stays reachable after scrolling", async ({ page }) => {
  await page.goto("/en");
  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect(page.locator(".landing-nav").getByRole("link", { name: "Sign in" })).toBeInViewport();
});
