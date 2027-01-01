// LIENS-20 (docs/140) : un slime se règle comme les autres objets.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('un slime posé propose « Quand il… » dans Construire et dans Orchestrer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="enemy"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  await page.locator('[data-equipment-model="slime"]').press('Enter');
  await page.locator('[data-slime-temper="hunter"]').click();
  await page.locator('[data-links]').locator('[data-new-reaction]', { hasText: '+ Quand il voit R-01…' }).click();
  await expect(page.locator(hooks.atelier.orchestrer)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.rx-work').first()).toContainText('voit R-01');
  // « Lien d'état » tombait en erreur dès qu'un slime était posé.
  await page.locator('[data-auto-mixed] select', { has: page.locator('option[value="link"]') }).selectOption('link');
  await expect(page.locator('[data-rx-card]')).toContainText('Lien d’état');
});
