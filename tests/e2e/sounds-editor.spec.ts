import { expect, test } from '@playwright/test';

test('Sons : le plan sélectionne une source et la préécoute se ferme avec l’atelier', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => {
    const close = AudioContext.prototype.close;
    AudioContext.prototype.close = function () {
      document.documentElement.dataset.soundContextClosed = 'true';
      return close.call(this);
    };
  });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const dock = page.getByRole('region', { name: 'Sons' });
  await expect(dock).toBeVisible({ timeout: 25_000 });
  await expect(dock.getByRole('heading', { name: 'Plan sonore' })).toBeVisible();
  expect((await page.locator('.studio-top').boundingBox())!.height).toBeLessThan(60);
  const pin = dock.locator('.sound-pins button').first();
  const source = await pin.getAttribute('aria-label');
  await pin.click();
  await expect(dock.locator('.sound-pins button[aria-pressed="true"]')).toHaveAttribute('aria-label', source!);
  await expect(dock.locator('.sound-source-list button[aria-pressed="true"]')).toHaveText(source!);

  await dock.getByRole('button', { name: 'Interactions', exact: true }).click();
  await dock.getByRole('button', { name: 'Écouter Choc', exact: true }).click();
  await expect(dock.getByRole('status').filter({ hasText: 'Préécoute · Choc' })).toBeVisible();
  await page.getByRole('button', { name: 'Construire', exact: true }).click();
  await expect(dock).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-sound-context-closed', 'true');
});
