import { test, expect } from '@playwright/test';

test('smoke test - check title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Markmap/);
  console.log('Smoke test passed: loaded page successfully!');
});
