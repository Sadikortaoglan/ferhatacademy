import { test, expect, type Page } from "@playwright/test";

const ADMIN_EMAIL = "admin@ferhatacademy.com";
const ADMIN_PASSWORD = "Admin123!";
const USER_EMAIL = "user@ferhatacademy.com";
const USER_PASSWORD = "User123!";

async function login(page: Page, email: string, password: string) {
  await page.goto("/tr/login");
  await page.getByLabel(/e-posta/i).fill(email);
  await page.getByLabel(/şifre/i).fill(password);
  await page.getByRole("button", { name: /giriş yap/i }).click();
  await page.waitForURL(/\/(admin|tr\/admin|dashboard|tr\/dashboard)/, { timeout: 10000 });
}

async function createItem(page: Page, title: string, status: "DRAFT" | "PUBLISHED") {
  await page.goto("/tr/admin/portfolio/new");
  await page.getByLabel(/Başlık \(TR\)/).fill(title);
  await page.getByLabel("Kısa Özet (TR)").fill(`${title} özeti`);
  await page.getByLabel("Kategori").fill("E2E");
  await page.getByLabel("Durum").selectOption(status);
  await page.getByRole("button", { name: "Sonuç Ekle" }).click();
  await page.getByLabel("Değer").fill("4.2x");
  await page.getByLabel("Açıklama (TR)").fill("E2E ROAS");
  await page.getByRole("button", { name: "Çalışmayı Oluştur" }).click();
  // Wait for the redirect from /new to the created item's edit page.
  await page.waitForURL((url) => /\/admin\/portfolio\/(?!new$)[^/]+$/.test(url.pathname), { timeout: 10000 });
}

async function deleteItem(page: Page, title: string) {
  await page.goto("/tr/admin/portfolio");
  const row = page.getByTestId("portfolio-row").filter({ hasText: title });
  await row.getByRole("button", { name: "Sil" }).click();
  await page.getByRole("button", { name: "Evet, sil" }).click();
  await expect(page.getByTestId("portfolio-row").filter({ hasText: title })).toHaveCount(0, { timeout: 10000 });
}

test.describe("Portfolio management", () => {
  test("admin publishes a work and it appears on the public portfolio page", async ({ page }) => {
    const title = `E2E Yayın ${Date.now()}`;
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await createItem(page, title, "PUBLISHED");

    await page.goto("/tr/portfolio");
    const card = page.getByTestId("portfolio-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    await card.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByText(`${title} özeti`)).toBeVisible();

    // Results entered in admin are shown in the results band.
    await expect(page.getByText("4.2x").first()).toBeVisible();
    await expect(page.getByText("E2E ROAS").first()).toBeVisible();

    await deleteItem(page, title);
    await page.goto("/tr/portfolio");
    await expect(page.getByTestId("portfolio-card").filter({ hasText: title })).toHaveCount(0);
  });

  test("draft works are hidden until published from the list", async ({ page }) => {
    const title = `E2E Taslak ${Date.now()}`;
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await createItem(page, title, "DRAFT");
    const editUrl = page.url();

    await page.goto("/tr/portfolio");
    await expect(page.getByTestId("portfolio-card").filter({ hasText: title })).toHaveCount(0);

    // Slug is auto-generated from the title; the draft detail page must 404.
    await page.goto(editUrl);
    const slug = await page.getByLabel(/Slug/).inputValue();
    const draftRes = await page.goto(`/tr/portfolio/${slug}`);
    expect(draftRes?.status()).toBe(404);

    await page.goto("/tr/admin/portfolio");
    const row = page.getByTestId("portfolio-row").filter({ hasText: title });
    await row.getByRole("button", { name: "Yayınla" }).click();
    await expect(row.getByRole("button", { name: "Yayından Kaldır" })).toBeVisible({ timeout: 10000 });

    const publishedRes = await page.goto(`/tr/portfolio/${slug}`);
    expect(publishedRes?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

    await deleteItem(page, title);
  });

  test("regular users cannot open the portfolio admin", async ({ page }) => {
    await login(page, USER_EMAIL, USER_PASSWORD);
    await page.goto("/tr/admin/portfolio");
    await expect(page).not.toHaveURL(/\/admin\/portfolio/);
  });
});
