// Zones de sol (question 3193, docs/206) : dessinées dans la vue avec l'outil Pièces, réglées dans
// l'inspecteur, puis reprises depuis le sol choisi.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('une zone dessinée sur le sol, sa bordure, puis choisie dans la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]'), left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-mode="zone"]').click();
  const [[ax, ay], [bx, by]] = await screen(view, [[-1.5, 0, 3], [0.5, 0, 5]]) as [[number, number], [number, number]];
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
  const zone = side.locator('[data-floor-zone="0"]');
  await expect(zone).toBeVisible();
  await expect(zone.locator('[data-floor-zone-figure="width"]')).toHaveValue('2');
  await expect(zone.locator('[data-floor-zone-figure="depth"]')).toHaveValue('2');
  await zone.locator('[data-floor-zone-border]').check();
  await expect(zone.locator('[data-floor-zone-border-width]')).toBeVisible();
  await expect(zone.locator('input[data-key^="floor-zone-border"]')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('zone.png') });
  await page.keyboard.press('Control+z');
  await expect(zone.locator('[data-floor-zone-border]')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await left.locator(hooks.leftTab.arborescence).click();

  // Chosen on the floor of the level: its room's zones, open.
  const [[x, y]] = await screen(view, [[-0.5, 0, 4]]) as [[number, number]];
  await page.mouse.click(x, y);
  const box = page.locator('[data-plan-room-floor-zones]:visible').first();
  await expect(box.locator('> summary')).toHaveText('Zones de sol 1');
  await page.screenshot({ path: test.info().outputPath('zone-choisie.png') });
  await box.locator('[data-floor-zone-remove]').click();
  await expect(page.locator('[data-floor-zone]')).toHaveCount(0);
});
