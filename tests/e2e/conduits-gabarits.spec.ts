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
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  await expect(side).toBeVisible();
  // The two gauges set the inside height of the next duct.
  await expect(side.locator('[data-duct-gauge="compact"]')).toHaveAttribute('aria-pressed', 'true');
  await side.locator('[data-duct-gauge="raised"]').click();
  await expect(side.locator('[data-duct-gauge="raised"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(side.locator('[data-duct-height]')).toHaveValue('0.6');
  await expect(side.locator('[data-duct-fill] option')).toHaveText(['Vide (aération)', 'Câbles', 'Tuyaux', 'Câbles et tuyaux']);

  // The level's duct: its insides chosen, the decor built in the room.
  await side.locator('[data-duct-item="conduit-1"]').click();
  // Opened and set in one go, before the browser tells of the opening: the card stays open.
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-duct-inspector] [data-duct-fold="style"] > summary')!.click();
    const fill = document.querySelector<HTMLSelectElement>('[data-duct-inspector] [data-duct-fill]')!;
    fill.value = 'both';
    fill.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(side.locator('[data-duct-fill]')).toHaveValue('both');
  await side.locator('[data-duct-leds]').check();
  await expect(side.locator('[data-duct-leds]')).toBeChecked();
  // Its cables and pipes are tubes of the level (CONDUITS-32): seen in the view, no object of the room.
  await expect.poll(async () => Number(await page.locator('canvas[data-robot-model]').getAttribute('data-tubes') ?? 0)).toBeGreaterThan(0);
  expect(await entityCount(page, 'plan-duct-conduit-1-cables')).toBe(0);
  expect(await entityCount(page, 'plan-duct-conduit-1-leds')).toBe(1);
});
