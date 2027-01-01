// Lot PLATEFORMES-2 (note 41 de greg) : un chemin de plateformes posé d'un clic, prolongé depuis
// la fiche (à niveau ou d'un saut plus haut), chaque partie sur pieds ou contre un mur d'elle-même.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('chemin de plateformes : posé, prolongé plus haut, puis raccourci depuis sa fiche', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  const before = await side.locator('[data-equipment-item]').count();
  await side.locator('[data-equipment-model="prefab:platform-path"]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 3);
  await side.locator('[data-equipment-item]').filter({ hasText: 'Chemin · 1' }).click();
  const path = page.locator('[data-platform-path]');
  await expect(path).toHaveAttribute('data-platform-path', '3');
  await expect(path).toContainText('4 points');
  // The last part runs towards +x: back west is refused; north, a hop higher, adds a part.
  await expect(path.locator('[data-path-rise="level"][data-path-side="west"]')).toBeDisabled();
  await path.locator('[data-path-rise="up"][data-path-side="north"]').click();
  await expect(page.locator('[data-platform-path]')).toHaveAttribute('data-platform-path', '4');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 4);
  await page.locator('[data-platform-path] [data-path-remove]').click();
  await expect(page.locator('[data-platform-path]')).toHaveAttribute('data-platform-path', '3');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 3);
});
