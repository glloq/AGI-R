// CONDUITS-1 (greg's notes 32-33): a duct drawn by its 3D points — Page↑ raises the next point
// while drawing and the duct keeps those heights; the menu reads in three steps.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('Conduits : tracé point par point en 3D, Page↑ monte le point suivant (CONDUITS-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="ducts"]').click();
  const side = left.locator('[data-duct-side]');
  await expect(side.getByRole('heading', { name: /1 · Type de conduit/ })).toBeVisible();
  await expect(side.getByRole('heading', { name: /3 · Tracer/ })).toBeVisible();

  await side.locator('[data-duct-draw]').click();
  const [first, second] = await screen(view, [[-1.2, 0, -0.6], [-1.2, 0, -3.4]]);
  await page.mouse.click(first![0], first![1]);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(side.locator('[data-duct-draw-level]')).toContainText('0,1 m');
  await page.mouse.click(second![0], second![1]);
  await expect(view).toHaveAttribute('data-duct-draft', '2');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0.1');
  await expect(side.getByRole('heading', { name: /Modifier le conduit/ })).toBeVisible();
});
