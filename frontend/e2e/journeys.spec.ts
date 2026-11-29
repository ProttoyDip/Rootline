import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

/** The five Stage 3 demo journeys (BUILD.md), on the seeded Demo Family. Screens are saved for the README. */
const PASSWORD = process.env.E2E_PASSWORD ?? "";
const SHOTS = "../docs/readme/screens";
mkdirSync(SHOTS, { recursive: true });

async function login(page: Page, who: string, locale = "en") {
  await page.goto(`/${locale}/login`);
  await page.getByLabel(/email|correo|ইমেইল|البريد/i).fill(`${who}@demo.rootline.test`);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button[type=submit]").click();
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  if (who === "amina") await page.goto(`/${locale}/home`);
}

function notice(daysOut: number): string {
  const d = new Date(Date.now() + daysOut * 86_400_000);
  const month = d.toLocaleString("en-US", { month: "long", timeZone: "America/New_York" });
  return [
    "EXECUTIVE OFFICE FOR IMMIGRATION REVIEW", "Demo Immigration Court, New York",
    "NOTICE OF HEARING IN REMOVAL PROCEEDINGS", "Name: RAHMAN, MD KARIM", "A-Number: A000-111-223",
    `Your master calendar hearing is scheduled for ${month} ${d.getDate()}, ${d.getFullYear()} at 9:00 AM`,
    "at Demo Immigration Court, 26 Demo Plaza, New York, NY.", "THIS IS DEMO DATA.",
  ].join("\n");
}

test("1. scan a notice and get 3 reminders", async ({ page }) => {
  await login(page, "amina", "en");
  await expect(page.getByText("Next up")).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/immigrant-home.png`, fullPage: true });
  await page.goto("/en/scan");
  await page.locator("#file").setInputFiles({ name: "karim-notice.txt", mimeType: "text/plain", buffer: Buffer.from(notice(14)) });
  await page.getByRole("button", { name: "Read this document" }).click();
  await page.waitForURL(/\/documents\//);
  await expect(page.getByText("3 reminders set")).toBeVisible();
  await expect(page.getByText(/judge can order you removed|বিচারক/).first()).toBeVisible(); // reminders use the person's own language
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/scan-result.png`, fullPage: true });
});

test("2. a scam message is likely a scam, with sources", async ({ page }) => {
  await login(page, "amina", "en");
  await page.goto("/en/scam");
  await page.locator("#text").fill("This is ICE officer Daniels on WhatsApp. Pay $900 by Zelle within 24 hours or you will be arrested.");
  await page.getByRole("button", { name: "Check this message" }).click();
  await expect(page.getByRole("heading", { name: "Likely a scam" })).toBeVisible();
  await expect(page.locator("a[href^='https://www.uscis.gov']").first()).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/scam-shield-verdict.png`, fullPage: true });
});

test("3. pre-flight catches the MD RAHMAN mismatch", async ({ page }) => {
  await login(page, "amina", "en");
  await page.goto("/en/preflight");
  await page.getByRole("button", { name: "Run the check" }).click();
  await expect(page.getByText("MD RAHMAN")).toBeVisible();
  await expect(page.getByText("Md. Rahman")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/filing-preflight-diff.png`, fullPage: true });
});

test("4. the case tops the attorney queue and is approved with an audit row", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, "grace", "en");
  await page.waitForURL(/\/pro/);
  const firstRow = page.locator("tbody tr").first();
  await expect(firstRow).toContainText("Amina Rahman");
  await expect(firstRow).toContainText("Missing evidence");
  await expect(page.getByText("Summary, every sentence cited")).toBeVisible({ timeout: 45_000 }); // live AI summary
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/attorney-queue.png` });
  await page.locator("table").focus();
  await page.keyboard.press("a");
  await expect(page.getByRole("status").filter({ hasText: "Amina Rahman: Approved" })).toBeVisible();
  // The family sees the attorney's access in their audit trail.
  await page.context().clearCookies();
  await login(page, "amina", "en");
  await page.goto("/en/privacy");
  await expect(page.getByText("Grace Okafor").first()).toBeVisible();
});

test("5. the emergency tap works offline and sends on reconnect", async ({ page, context }) => {
  await login(page, "amina", "en");
  await expect(page.getByRole("button", { name: /Emergency/ })).toBeVisible();
  await context.setOffline(true);
  const sos = page.getByRole("button", { name: /Emergency/ });
  const box = await sos.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toBeVisible(); // opens in place: no page load needed offline
  // nothing floats over the alert, the toolbar included
  expect(await page.getByRole("navigation", { name: "Main" }).evaluate((el) => { const r = el.firstElementChild!.getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.bottom - 20)?.closest("[role=dialog]"); })).toBe(true);
  await expect(page.getByText(/You're offline\. 1 alert is waiting/)).toBeVisible();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  // demo addresses cannot receive mail, so the screen must not claim delivery
  await expect(page.getByText("Simulated, not sent").first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/emergency-sent.png`, fullPage: true });
});

test("Arabic renders right to left, and the rights card comes from the vetted file", async ({ page }) => {
  await login(page, "amina", "ar");
  await page.goto("/ar/encounter");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "اعرف حقوقك" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/encounter-mode-arabic.png`, fullPage: true });
  await page.goto("/ar/home");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("Employer sees only consenting employees; remittance shows the cash tax", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, "jordan", "en");
  await page.waitForURL(/\/employer/);
  await expect(page.getByText("Rosa Delgado")).toBeVisible();
  await expect(page.getByText("Kwame Mensah")).toHaveCount(0);
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/employer-permit-radar.png` });
  await page.context().clearCookies();
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "amina", "en");
  await page.goto("/en/remit");
  await expect(page.getByText("Cash tax (1%)")).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SHOTS}/remittance-saver.png`, fullPage: true });
});
