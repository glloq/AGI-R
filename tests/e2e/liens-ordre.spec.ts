// LIENS-14 (docs/140) : trois boutons posés d'affilée, puis l'énigme « dans l'ordre ».
import { expect, test } from '@playwright/test';
import { schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

test('trois clics posent trois boutons côte à côte ; « Trois boutons dans l’ordre » les relie à la sortie', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  const name = page.locator('[data-edit-label]');
  for (const label of ['Bouton poussoir mural', 'Bouton poussoir mural 2', 'Bouton poussoir mural 3']) {
    await page.locator('[data-equipment-model="kit:wall-button"]').click();
    await expect(name).toHaveValue(label);
  }
  await page.locator('[data-tool-tile="platform"]').click();
  await page.locator('[data-equipment-model="exit"]').click();
  // Beside each other on the wall, none carried by another.
  await page.locator('[data-left-tab="tree"]').click();
  const buttons = page.locator('[data-tree-item*="button"]');
  await expect(buttons).toHaveCount(3);
  for (const text of await buttons.allInnerTexts()) expect(text.match(/Bouton poussoir/g)).toHaveLength(1);

  await page.locator(hooks.atelier.orchestrer).click();
  await page.locator('[data-mixed-first-model="in-order"]').click();
  await expect(page.locator('[data-mixed-first-model]')).toHaveCount(0);
  await expect(page.locator('[data-auto-mixed]')).toContainText('Ordre des boutons');

  // The exit no longer lets R-01 out before the order is right.
  await page.locator(hooks.atelier.construire).click();
  await expect(page.locator('[data-edit-label]')).toHaveValue('Sortie');
  await expect(page.locator('label', { hasText: 'Verrouillée au départ' }).locator('input')).toBeChecked();
});
