// Lot CONDUITS-2 (note 36 de greg) : deux gabarits de conduit et leur intérieur, depuis l'outil « Conduits ».
import { expect, test } from '@playwright/test';
import { entityCount, fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('Conduits : gabarit « Tank levé », intérieur câbles et tuyaux et points LED sur un conduit posé', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = left.locator('[data-duct-side]');
  await expect(side).toBeVisible();
  // The two gauges set the inside height of the next duct.
  await expect(side.locator('[data-duct-gauge="compact"]')).toHaveAttribute('aria-pressed', 'true');
  await side.locator('[data-duct-gauge="raised"]').click();
  await expect(side.locator('[data-duct-gauge="raised"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(side.locator('[data-duct-height]')).toHaveValue('0.6');
  await expect(side.locator('[data-duct-fill] option')).toHaveText(['Vide (aération)', 'Câbles', 'Tuyaux', 'Câbles et tuyaux']);

  // The level's duct: its insides chosen, the decor built in the room.
  await side.locator('[data-duct-item="conduit-1"]').click();
  await side.locator('[data-duct-fold="style"] > summary').click();
  await side.locator('[data-duct-fill]').selectOption('both');
  await expect(side.locator('[data-duct-fill]')).toHaveValue('both');
  await side.locator('[data-duct-leds]').check();
  await expect(side.locator('[data-duct-leds]')).toBeChecked();
  expect(await entityCount(page, 'plan-duct-conduit-1-cables')).toBe(1);
  expect(await entityCount(page, 'plan-duct-conduit-1-leds')).toBe(1);
});
