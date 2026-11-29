import { expect, test, type Page } from "@playwright/test";

/** The landing bar links and who may open which page. The server enforces access; this is what people see. */
const PASSWORD = process.env.E2E_PASSWORD ?? "";

async function signIn(page: Page, who: string) {
  await page.locator("#email").fill(`${who}@demo.rootline.test`);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button[type=submit]").click();
}

for (const [link, says, who, lands] of [
  ["Families", "For families", "amina", "/home"],
  ["Legal teams", "For legal teams", "grace", "/pro"],
  ["Employers", "For employers", "jordan", "/employer"],
] as const) {
  test(`"${link}" says what it opens, then opens it after sign-in`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en");
    await page.locator(".landing-nav nav a", { hasText: link }).first().click();
    await expect(page).toHaveURL(/\/en\/login\?next=/);
    await expect(page.locator("main")).toContainText(says);
    await signIn(page, who);
    await expect(page).toHaveURL(new RegExp(`/[a-z]{2}${lands}$`));
  });
}

test("an address outside the app is never followed after sign-in", async ({ page }) => {
  await page.goto("/en/login?next=https://example.com");
  await signIn(page, "amina");
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/[a-z]{2}\/home$/);
});

for (const [who, path] of [["amina", "pro"], ["amina", "employer"], ["grace", "plan"], ["jordan", "privacy"], ["jordan", "pro"]] as const) {
  test(`${who} opening /${path} is told why, with a way on, not left loading`, async ({ page }) => {
    await page.goto("/en/login");
    await signIn(page, who);
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    await page.goto(`/en/${path}`);
    await expect(page.getByText("This page is for another kind of account.")).toBeVisible();
    await page.getByRole("link", { name: "Go to my page" }).click();
    await expect(page).toHaveURL(/\/(home|pro|employer)$/);
    await expect(page.getByText("This page is for another kind of account.")).toHaveCount(0);
  });
}
