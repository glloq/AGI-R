// Lot ROBOTS-1 (docs/133) : un robot mobile du kit se pose depuis Outils › Industrie, et sa fiche
// « Déplacement » le fait partir seul, avec un trajet que l'on allonge point par point.
import { expect, test } from '@playwright/test';
import { fixtureRoom, frameSelection, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('robot mobile : posé depuis Industrie, il part tout seul sur son trajet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Industrie');
  await left.locator('[data-equipment-side] [data-equipment-model="kit:quadruped"]').click();
  const sheet = page.locator('[data-mobile-robot="quadruped"]');
  await expect(sheet).toBeVisible();
  // It carries nobody: no « R-01 dessus ».
  await expect(sheet.locator('[data-platform-move]')).toHaveCount(3);
  await expect(sheet.locator('[data-platform-move="none"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-platform-move="cycle"]').click();
  await expect(sheet.locator('[data-route-points="1"]')).toBeVisible();
  await expect(page.locator('[data-jump-labels] [data-jump-label="route-1"]')).toBeVisible();
  await sheet.locator('[data-route-add]').click();
  await expect(sheet.locator('[data-route-points="2"]')).toBeVisible();
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-fiche.png` });
  await expect(canvas).toHaveAttribute('data-edit-selection', /./);
});
