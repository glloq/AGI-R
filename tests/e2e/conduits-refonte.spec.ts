// Lot CONDUITS-3 (greg 2026-12-19 « création, édition et suppression beaucoup plus simples ») : un
// conduit prolongé depuis son bout, son style gardé pour les suivants, un conduit supprimé de la liste.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('Conduits : prolongé depuis son bout, style gardé pour le suivant, supprimé depuis la liste (CONDUITS-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Two rooms (x −3..3, z −4..0 and 0..6) and their duct « conduit-1 » along x = 0.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await openTool(left, 'ducts');
  const side = left.locator('[data-duct-side]');

  // A straight duct in the south room, then made longer from its arrival: straight on (one side),
  // then around a corner.
  for (const [x, y] of await screen(view, [[2.5, 0, -3.4], [0.5, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  const [[ex, ey]] = await screen(view, [[0.5, 0.51, -3.4]]) as [[number, number]];
  await page.mouse.click(ex, ey);
  await expect(side.locator('[data-duct-extend-hint]')).toBeVisible();
  const [[nx, ny]] = await screen(view, [[-1.5, 0, -3.4]]) as [[number, number]];
  await page.mouse.click(nx, ny);
  await expect(side.locator('[data-duct-draw-level]')).toContainText('Prolonge « conduit-2 »');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-points', '2.5 -3.4,-1.5 -3.4');
  // Still on its arrival: one more click goes on, around a corner.
  const [[cx, cy]] = await screen(view, [[-1.5, 0, -1.4]]) as [[number, number]];
  await page.mouse.click(cx, cy);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-points', '2.5 -3.4,-1.5 -3.4,-1.5 -1.4');
  await expect(side.locator('[data-duct-item]')).toHaveCount(2);

  // Its style changed, kept for the next ducts.
  await side.locator('[data-duct-look="rust"]').click();
  await expect(side.locator('[data-duct-look="rust"]')).toHaveAttribute('aria-pressed', 'true');
  await side.locator('[data-duct-style-keep]').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);
  await expect(side.locator('[data-duct-style="next"] [data-duct-look="rust"]')).toHaveAttribute('aria-pressed', 'true');

  // Taken out from the list, back with Ctrl+Z.
  await side.locator('[data-duct-item-remove="conduit-2"]').click();
  await expect(side.locator('[data-duct-item="conduit-2"]')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(side.locator('[data-duct-item="conduit-2"]')).toHaveCount(1);
});
