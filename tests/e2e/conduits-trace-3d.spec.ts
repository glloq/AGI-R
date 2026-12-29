// CONDUITS-1 (greg's notes 32-33): a duct drawn by its 3D points — Page↑ raises the next point
// while drawing and the duct keeps those heights; the menu reads in three steps.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, fromAbove, openTestRoom, openTool } from './helpers';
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

test('Conduits : tracé point par point en 3D, Page↑ monte le point suivant (CONDUITS-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await fromAbove(page);
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // Lot CD-7: ready to lay at once; CONDUITS-3: the next duct's style in one card.
  await expect(side.locator('[data-duct-howto]')).toBeVisible();
  await expect(side.locator('[data-duct-style="next"]')).toBeVisible();

  const [first, second] = await screen(view, [[-1.2, 0, -0.6], [-1.2, 0.1, -3.4]]);
  await page.mouse.click(first![0], first![1]);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(side.locator('[data-duct-draw-level]')).toContainText('0,1 m');
  await page.mouse.click(second![0], second![1]);
  await expect(view).toHaveAttribute('data-duct-draft', '2');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0.1');
  await expect(side.getByRole('heading', { name: 'Conduit 2' })).toBeVisible();
});

test('Conduits : glisser au sol pose un conduit droit, jusque dans le vide (CD-7)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await left.locator('[data-tool-tile="ducts"]').click();
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  await expect(side.locator('[data-duct-howto]')).toBeVisible();

  // No button first: pressed in the room, dragged west past its wall, released in the void.
  const [from, to] = await screen(view, [[-1.2, 0, -2], [-5, 0, -2.2]]);
  await page.mouse.move(from![0], from![1]);
  await page.mouse.down();
  await page.mouse.move((from![0] + to![0]) / 2, (from![1] + to![1]) / 2, { steps: 4 });
  await page.mouse.move(to![0], to![1], { steps: 4 });
  await page.mouse.up();
  // Laid at once, straight along X (the small slip in Z dropped), its end in the void closed.
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-points', '-1.2 -2,-5 -2');
  await expect(view).toHaveAttribute('data-duct-ends', 'open,cap');

  // Clicks in the void lay points too; the last one clicked again finishes the duct.
  const [a, b] = await screen(view, [[5, 0, -3], [5, 0, 2]]);
  await page.mouse.click(a![0], a![1]);
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);
  await page.mouse.click(b![0], b![1]);
  await expect(view).toHaveAttribute('data-duct-draft', '2');
  await page.waitForTimeout(400);
  await page.mouse.click(b![0], b![1]);
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-points', '5 -3,5 2');
  await expect(view).toHaveAttribute('data-duct-ends', 'cap,cap');
});
