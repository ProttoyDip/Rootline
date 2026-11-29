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

test("the face can be dragged anywhere, stays there, and dragging never alerts or opens the chat", async ({ page }) => {
  await signIn(page, "amina", "documents");
  await face(page).waitFor();
  const start = (await face(page).boundingBox())!;
  await page.mouse.move(start.x + 32, start.y + 32);
  await page.mouse.down();
  await page.mouse.move(80, 220, { steps: 8 });
  await page.waitForTimeout(1400); // longer than the alert hold: a drag must never send one
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const moved = (await face(page).boundingBox())!;
  expect(Math.abs(moved.x + 32 - 80)).toBeLessThan(30);
  expect(Math.abs(moved.y + 32 - 220)).toBeLessThan(30);

  await page.goto("/en/more"); // the same place on another page, after a full load
  await expect.poll(async () => Math.abs((await face(page).boundingBox())!.y - moved.y)).toBeLessThan(2);

  await page.mouse.move(moved.x + 32, moved.y + 32);
  await page.mouse.down();
  await page.mouse.move(-200, -200, { steps: 5 }); // cannot be thrown off the screen
  await page.mouse.up();
  const corner = (await face(page).boundingBox())!;
  expect(corner.x).toBeGreaterThanOrEqual(0);
  expect(corner.y).toBeGreaterThanOrEqual(0);

  await face(page).focus();
  await page.keyboard.press("ArrowDown");
  expect((await face(page).boundingBox())!.y).toBeGreaterThan(corner.y);

  await face(page).click(); // still a tap, and the panel stays on screen
  const panel = (await page.getByRole("dialog", { name: "Help" }).boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(0);
  expect(panel.y + panel.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
});

// short windows: everything stays inside the panel, the panel inside the screen, and the face stays uncovered
for (const [width, height] of [[1280, 560], [700, 520], [390, 640]] as const) {
  test(`the chat window holds its contents at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signIn(page, "amina", "documents");
    await face(page).click();
    const dialog = page.getByRole("dialog", { name: "Help" });
    await dialog.waitFor();
    await page.waitForTimeout(400); // let the entrance finish before measuring
    const panel = (await dialog.boundingBox())!;
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(height + 1);
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width + 1);
    for (const name of ["Send", "Send to my representative", "Close chat"]) {
      const b = (await dialog.getByRole("button", { name, exact: true }).boundingBox())!;
      expect(b.y, name).toBeGreaterThanOrEqual(panel.y - 1);
      expect(b.y + b.height, name).toBeLessThanOrEqual(panel.y + panel.height + 1);
    }
    const f = (await face(page).boundingBox())!;
    const overlaps = f.x < panel.x + panel.width && f.x + f.width > panel.x && f.y < panel.y + panel.height && f.y + f.height > panel.y;
    expect(overlaps).toBe(false);
  });
}

test("a shaky finger during a hold still sends the alert", async ({ page }) => {
  await signIn(page, "amina", "documents");
  await face(page).waitFor();
  const box = (await face(page).boundingBox())!;
  await page.mouse.move(box.x + 32, box.y + 32);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.move(box.x + 50, box.y + 46, { steps: 3 }); // wobble after it has started turning red
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(page.getByRole("dialog", { name: "Alert started" })).toBeVisible();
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
