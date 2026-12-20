// Lot OU-1 (greg 2026-12-11, questions 300 to 307), then OUTILS-2 (greg 2026-12-18): the « Outils »
// tab of the left panel, apart from the catalogue. It opens first at the first launch, then the tab
// the author last chose; the 4 families stay on the left, a family shows its tools on top, a tool
// opens its panel below, and a family chosen again opens its tool last used.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test.use({ storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4173', localStorage: [{ name: 'agi-r-adaptive-resolution', value: 'off' }, { name: 'agi-r-lab-robot-boot', value: 'off' }] }] } });

test('onglet Outils : ouvert au premier lancement, puis le dernier choisi ; familles à gauche, outil en dessous', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=construire');
  const left = page.locator('[data-panel="left"]');
  const tabs = left.getByRole('tab');
  // PR 340: Arborescence | Catalogue | Outils, Outils still chosen at the first launch.
  await expect(tabs.filter({ visible: true })).toHaveText(['Arborescence', 'Catalogue', 'Outils']);
  const tools = left.locator(hooks.leftTab.outils);
  await expect(tools).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  const home = left.locator('[data-tools-home]');
  await expect(home).toBeVisible();
  // Architecture first, its tools on top, nothing open below yet.
  await expect(left.locator('[data-tool-family="architecture"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-tools-open]')).toBeHidden();
  // Another family: its tools; one of them opens its panel below, the row stays on top.
  await left.locator('[data-tool-family="medias"]').click();
  await home.getByRole('button', { name: 'Haut-parleurs', exact: true }).click();
  await expect(home).toBeVisible();
  await expect(left.locator('[data-route-family]')).toHaveText('Haut-parleurs');
  await expect(left.locator('[data-tool-tile="speaker"]')).toHaveAttribute('aria-pressed', 'true');
  // Back to Architecture (nothing used there: the panel goes), then « Médias » reopens its speakers.
  await left.locator('[data-tool-family="architecture"]').click();
  await expect(left.locator('[data-route-side]')).toBeHidden();
  await expect(home.getByRole('button', { name: 'Escaliers et ascenseurs', exact: true })).toBeVisible();
  await left.locator('[data-tool-family="medias"]').click();
  await expect(left.locator('[data-route-family]')).toHaveText('Haut-parleurs');
  await expect(left.locator('[data-route-side]')).toBeVisible();
  // The author's last tab comes back with the page.
  await left.locator(hooks.leftTab.catalogue).click();
  await page.reload();
  await expect(left.locator(hooks.leftTab.catalogue)).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  await expect(left.locator('[data-left-tools]')).toBeHidden();
});
