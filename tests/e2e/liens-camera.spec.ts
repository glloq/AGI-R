// LIENS-17 (docs/140) : une caméra posée d'un clic va au mur, et sert de capteur.
import { expect, test } from '@playwright/test';
import { schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

test('caméra : posée au mur en hauteur, « + Quand il détecte… », puis l’énigme « Repéré par une caméra »', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Médias' }).click();
  await page.locator('[data-tool-tile="camera"]').click();
  await page.locator('[data-equipment-model="security-camera"]').click();
  await expect(page.locator('[data-links]')).toContainText('+ Quand il détecte…');
  await page.locator('[data-left-tab="tree"]').click();
  // Carried by a wall, not by the floor.
  await expect(page.locator('[data-tree-item*="wall"], [data-tree-item*="mur"]').filter({ hasText: 'Caméra de surveillance' })).not.toHaveCount(0);
  await page.locator(hooks.atelier.orchestrer).click();
  await page.locator('[data-mixed-first-model="spotted"]').click();
  await expect(page.locator('[data-auto-mixed]')).toContainText('Repéré : Caméra de surveillance');
  await expect(page.getByLabel('Raison affichée').first()).toHaveValue('Repéré');
});
