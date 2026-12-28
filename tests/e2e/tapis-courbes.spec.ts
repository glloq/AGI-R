// Docs/223 (greg 2026-12-28): the corners of a belt drawn by points are curves, flat or banked,
// chosen before it is drawn or in the inspector.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool, selectEntity } from './helpers';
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

test('Plateformes › Tapis : le coin tracé est une courbe, relevée ou à angle droit au choix', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'platform');
  await left.locator('[data-platform-tab="belt"]').click();
  const tool = left.locator('[data-conveyor-tool]');
  await tool.locator('[data-conveyor-settings] > summary').click();
  await expect(tool.locator('[data-conveyor-turns="curve"]')).toHaveAttribute('aria-pressed', 'true');
  await tool.locator('[data-conveyor-draw]').click();
  const [a, b] = await screen(view, [[-1.5, 0.4, 0.5], [1, 0.4, 2.5]]);
  await page.mouse.click(a![0], a![1]);
  await page.mouse.click(b![0], b![1]);
  await page.keyboard.press('Enter');
  await expect(tool.locator('[data-conveyor-message]')).toContainText('1 virage');

  await selectEntity(page, 'convoyeur-1-v1');
  const right = page.locator('[data-panel="right"]');
  const sheet = right.locator('[data-form-settings="conveyor-line"]');
  await expect(sheet).toContainText('Virage 1');
  await expect(sheet.locator('[data-belt-turns="curve"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-belt-turns-hint]')).toContainText('R-01 tient');
  const [mid] = await screen(view, [[0.6, 0.4, 1]]);
  await page.mouse.move(mid![0], mid![1]);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -240);
  await page.waitForTimeout(600);
  await view.screenshot({ path: test.info().outputPath('virage-plat.png') });

  await sheet.locator('[data-belt-turns="banked"]').click();
  await expect(sheet.locator('[data-belt-bank="18"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-belt-bank="26"]').click();
  await expect(sheet.locator('[data-belt-bank="26"]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(600);
  await view.screenshot({ path: test.info().outputPath('virage-releve.png') });

  // Back to square corners: the curve is gone, the sheet stays on the line by its first piece.
  await selectEntity(page, 'convoyeur-1-1');
  await sheet.locator('[data-belt-turns="square"]').click();
  await expect(sheet.locator('[data-belt-turns="square"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-belt-radius]')).toHaveCount(0);
});
