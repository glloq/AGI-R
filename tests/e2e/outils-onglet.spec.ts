// Lot OU-1 (greg 2026-12-11, questions 300 to 307): the « Outils » tab of the left panel, apart from
// the catalogue. It opens first at the first launch, then the tab the author last chose; a tile
// opens its tool's panel, « ← Tous les outils » comes back.
import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4173', localStorage: [{ name: 'agi-r-adaptive-resolution', value: 'off' }, { name: 'agi-r-lab-robot-boot', value: 'off' }] }] } });

test('onglet Outils : ouvert au premier lancement, puis le dernier choisi ; tuile et retour', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=construire');
  const left = page.locator('[data-panel="left"]');
  const tabs = left.getByRole('tab');
  await expect(tabs.filter({ visible: true })).toHaveText(['Outils', 'Catalogue', 'Arborescence']);
  const tools = left.getByRole('tab', { name: 'Outils' });
  await expect(tools).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  const home = left.locator('[data-tools-home]');
  await expect(home).toBeVisible();
  // A tile: the tool's panel, its family shown; back to the tiles.
  await home.getByRole('button', { name: 'Haut-parleurs', exact: true }).click();
  await expect(home).toBeHidden();
  await expect(left.locator('[data-route-family]')).toHaveText('Haut-parleurs');
  await expect(left.locator('[data-route-equipment="speaker"]')).toHaveAttribute('aria-pressed', 'true');
  await left.locator('[data-tools-back]').click();
  await expect(home).toBeVisible();
  await expect(left.locator('[data-route-side]')).toBeHidden();
  // The author's last tab comes back with the page.
  await left.getByRole('tab', { name: 'Catalogue' }).click();
  await page.reload();
  await expect(left.getByRole('tab', { name: 'Catalogue' })).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  await expect(left.locator('[data-left-tools]')).toBeHidden();
});
