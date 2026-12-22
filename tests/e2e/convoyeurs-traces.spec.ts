// CONVOYEURS-1 (docs/132, greg 2026-12-21): a conveyor line laid by 3D points in « Outils ›
// Industrie »: clicks at the chosen height, a corner added on its own, Page↑ for a slope, Entrée.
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

test('Industrie : convoyeur tracé par points, coin à angle droit et pente (CONVOYEURS-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'industry');
  const tool = left.locator('[data-conveyor-tool]');
  await expect(tool).toBeVisible();
  await tool.locator('[data-conveyor-dress="grid"]').click();
  await tool.locator('[data-conveyor-draw]').click();
  const [a, b] = await screen(view, [[-1.5, 0.4, 0.5], [0.5, 0.4, 2]]);
  await page.mouse.click(a![0], a![1]);
  // The second click is off the axes: a corner at right angles comes with it.
  await page.mouse.click(b![0], b![1]);
  await expect(tool.locator('[data-conveyor-hint]')).toContainText('40 cm');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(tool.locator('[data-conveyor-hint]')).toContainText('60 cm');
  const [c] = await screen(view, [[1.5, 0.6, 2]]);
  await page.mouse.click(c![0], c![1]);
  await page.keyboard.press('Enter');
  await expect(tool.locator('[data-conveyor-line="convoyeur-1"]')).toContainText('3 tronçon(s)');
  await expect(tool.locator('[data-conveyor-line="convoyeur-1"]')).toContainText('Grilles');
  await expect(view).toHaveAttribute('data-conveyor-points', /;.*;.*;/);
  // Close up for the report (lot CONVOYEURS-1): legs, grids and the slope.
  const [mid] = await screen(view, [[0, 0.5, 1.2]]);
  await page.mouse.move(mid![0], mid![1]);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -240);
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath('convoyeur-trace.png') });
  // INSPECTEUR-5: way and speed are the line's, asked once; its rare inputs wait in one line.
  await selectEntity(page, 'convoyeur-1-1');
  const right = page.locator('[data-panel="right"]');
  await expect(right.locator('[data-conveyor-line-speed]')).toBeVisible();
  await expect(right.locator('[data-field="on"]')).toBeVisible();
  await expect(right.locator('[data-field="axis"], [data-field="speed"]')).toHaveCount(0);
  const spare = right.locator('[data-spare-inputs]');
  await expect(spare).not.toHaveAttribute('open');
  await expect(spare.locator('[data-connection-input="reverse"]')).toContainText('« inverser »');
});
