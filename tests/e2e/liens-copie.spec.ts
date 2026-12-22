// LIENS-18 (docs/140) : « Copier / Coller » dans « Construire » garde la logique.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('un bouton et son voyant recopiés : le fil vient avec, Ctrl+Z retire tout', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  await page.locator('[data-equipment-model="kit:wall-button"]').click();
  await page.locator('[data-links]').getByRole('button', { name: '+ Voyant' }).click();
  await page.locator('[data-left-tab="tree"]').click();
  const objects = page.locator('[data-tree-item]').filter({ hasNot: page.locator('[data-tree-item]') }).filter({ hasText: /Bouton poussoir|Voyant/ });
  await expect(objects).toHaveCount(2);
  await objects.nth(0).click();
  await objects.nth(1).click({ modifiers: ['Shift'] });
  await page.locator('[data-edit-copy]').click();
  await page.locator('[data-edit-paste]').click();
  await expect(page.locator('[data-edit-message], .sandbox-editor [role="status"]').first()).toContainText('2 élément(s) collé(s) avec 1 fil');
  await expect(objects).toHaveCount(4);
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('[data-auto-mixed]')).toContainText('Bouton poussoir mural 2');
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-auto-mixed]')).not.toContainText('Bouton poussoir mural 2');
  // LIENS-19 : le clavier est encore sur l'onglet ; Ctrl+Maj+Z rétablit, comme dans Meshs et le plan.
  await page.keyboard.press('Control+Shift+z');
  await expect(page.locator('[data-auto-mixed]')).toContainText('Bouton poussoir mural 2');
});
