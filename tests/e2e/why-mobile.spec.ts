import { test, expect } from '@playwright/test';
test('mobile company overview keeps reviews visible and leaves contact and tablet layouts intact', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en');
  const home = page.locator('.why-us-home');
  await expect(home.locator('.licence-card')).toBeHidden();
  await expect(home.locator('.why-rating-card')).toBeVisible();
  await expect(home.locator('.why-quote').first()).toBeVisible();
  const about = home.getByRole('button', { name: 'More about Stella' });
  await about.click();
  const sheet = home.getByRole('dialog', { name: 'More about Stella' });
  await expect(sheet).toBeVisible();
  await sheet.locator('summary').first().click();
  await expect(sheet.locator('a[href$=".pdf"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(about).toBeFocused();
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(about).toBeHidden();
  await expect(home.locator('.licence-card')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/contact');
  await expect(page.locator('.why-us-contact .licence-card')).toBeVisible();
});
