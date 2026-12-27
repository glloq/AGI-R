import { expect, test } from '@playwright/test';

test('niveau 3 : démarrage autonome depuis le catalogue', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./studio/?page=jouer&scene=niveau-3');
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible({ timeout: 90000 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Relève de nuit');
  await expect(page.locator('[data-edit-pivot], [data-plan-canvas]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
