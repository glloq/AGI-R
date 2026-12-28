// Lot ROBOTS-1 (docs/133) : un robot mobile du kit se pose depuis Outils › Plateformes › Robots, et sa fiche
// « Déplacement » le fait partir seul, avec un trajet que l'on allonge point par point.
import { expect, test } from '@playwright/test';
import { fixtureRoom, frameSelection, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('robot mobile : posé depuis Plateformes, il part tout seul sur son trajet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  await left.locator('[data-platform-tab="robot"]').click();
  await expect(left.locator('[data-equipment-side] [data-equipment-model]')).toHaveCount(6);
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
  // ROBOTS-2: round what bars its way, the longest detour beside it.
  await sheet.locator('[data-route-around]').check();
  await expect(sheet.locator('input[data-route="around"]')).toHaveValue('4');
  await sheet.locator('[data-route-around]').scrollIntoViewIfNeeded();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-detour.png` });
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-fiche.png` });
  await expect(canvas).toHaveAttribute('data-edit-selection', /./);
  await expect(left.locator('[data-equipment-item]').last()).toContainText('Roule tout seul, 2 points');
  // TRAJETS-1: the whole way traced again, one click per point; Échap leaves it as it was.
  const box = (await canvas.boundingBox())!;
  const at = (x: number, y: number) => page.mouse.click(box.x + box.width * x, box.y + box.height * y);
  const bar = page.locator('[data-way-bar]');
  await sheet.locator('[data-route-trace]').click();
  await expect(bar).toBeVisible();
  await at(0.4, 0.6);
  await expect(bar).toContainText('1 point');
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
  await expect(sheet.locator('[data-route-points="2"]')).toBeVisible();
  await sheet.locator('[data-route-trace]').click();
  await at(0.4, 0.6);
  await at(0.6, 0.6);
  await at(0.6, 0.75);
  await expect(bar).toContainText('3 points');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/trajet-trace.png` });
  await page.keyboard.press('Enter');
  await expect(bar).toBeHidden();
  await expect(sheet.locator('[data-route-points="3"]')).toBeVisible();
  await expect(page.locator('[data-route-handle]')).toHaveCount(3);
});
