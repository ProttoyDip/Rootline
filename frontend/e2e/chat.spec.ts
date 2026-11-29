import { expect, test, type Page } from "@playwright/test";

/** The face button: tap for the chat, hold for the alert. Messages here are ones the rules route by themselves,
 *  so no outside AI service is needed. */
const PASSWORD = process.env.E2E_PASSWORD ?? "";

async function signIn(page: Page, who: string, path: string) {
  await page.goto("/en/login");
  await page.locator("#email").fill(`${who}@demo.rootline.test`);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button[type=submit]").click();
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`/en/${path}`);
}

const face = (page: Page) => page.getByRole("button", { name: "Chat. Hold for Emergency" });

async function hold(page: Page, ms: number, during?: () => Promise<void>) {
  const box = (await face(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await during?.();
  await page.mouse.up();
}

test("a tap opens the chat, a half hold does nothing, a full hold turns red and sends the alert", async ({ page }) => {
  await signIn(page, "amina", "documents");
  const chat = page.getByRole("dialog", { name: "Help" });
  const colour = () => face(page).locator(".helper-face").evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect.poll(colour).toBe("rgb(29, 78, 107)"); // navy
  const navy = await colour();

  await face(page).click();
  await expect(chat).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(chat).toHaveCount(0);

  await hold(page, 700);
  await expect(page.getByRole("dialog")).toHaveCount(0); // neither chat nor alert
  await expect.poll(colour).toBe(navy);

  await hold(page, 1300, async () => expect(await colour()).not.toBe(navy));
  await expect(page.getByRole("dialog", { name: "Alert started" })).toBeVisible();
});

test("the keyboard does the same: Enter opens the chat", async ({ page }) => {
  await signIn(page, "amina", "documents");
  await face(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Help" })).toBeVisible();
});

test("a message reaches the representative and the reply comes back", async ({ page, browser }) => {
  const words = `My case needs a look ${Date.now() % 100000}`;
  await signIn(page, "amina", "documents");
  await face(page).click();
  await page.getByRole("textbox", { name: "Your message" }).fill(words);
  await page.getByRole("button", { name: "Send to my representative" }).click();
  await expect(page.getByText("Sent to your representative. A person will reply here.").last()).toBeVisible();

  const staff = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await signIn(staff, "grace", "pro");
  await staff.locator("tbody tr", { hasText: "Question asked" }).filter({ hasText: "Amina" }).first().click();
  await expect(staff.getByText(words)).toBeVisible({ timeout: 45_000 }); // the drawer waits for the live AI summary
  const answer = `We will call you about it ${Date.now() % 100000}`;
  await staff.getByLabel("Reply to the family").fill(answer);
  await staff.getByRole("button", { name: "Send reply" }).click();
  await expect(staff.getByText(answer)).toBeVisible();

  await page.reload();
  await expect(page.getByText("New reply")).toBeAttached();
  await face(page).click();
  await expect(page.getByRole("dialog", { name: "Help" }).getByText(answer)).toBeVisible();
});
