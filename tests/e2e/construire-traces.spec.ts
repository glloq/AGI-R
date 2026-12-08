// Lot C4 (onglet Construire) : points de passage d'un câble ou d'un tuyau tapés, ajoutés et retirés
// depuis la fenêtre « Tracés » ; un tuyau qui finit sur un autre s'y raccorde en té.
import { expect, test, type Locator } from '@playwright/test';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}
const path = async (view: Locator) => (await view.getAttribute('data-tube-path'))!.split(';').map(point => point.split(',').map(Number));

test('tracés : points de passage tapés, ajoutés, retirés ; un tuyau raccordé en té sur un autre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=cables-et-tuyaux&edit=1&atelier=construire');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();

  // A fire pipe: from the floor to the north wall.
  await left.locator('[data-catalog-route="pipe:incendie"]').click();
  for (const [x, y] of await screen(view, [[-0.5, 0, 0.5], [2.2, 1.2, -2.925]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  const host = await path(view);
  expect(host).toHaveLength(4);

  // Its points, listed: the second one raised by 30 cm leaves the floor (no face any more).
  const points = page.locator('[data-tube-points]');
  await expect(points.locator('[data-tube-points-title]')).toHaveText('Points de passage (4)');
  const y2 = points.getByLabel('Point 2, Y (hauteur)');
  await y2.fill('0.34');
  await y2.press('Enter');
  // (the pipe is squared again: elbows may come around it)
  await expect.poll(async () => (await path(view)).some(item => item.join() === '2.2,0.34,0.5')).toBe(true);
  // Undo puts it back on the floor.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await path(view)).map(item => item.join()).join(';')).toBe(host.map(item => item.join()).join(';'));
  // « + » after the first point: one more, halfway; « − » removes it again.
  await points.getByRole('button', { name: 'Ajouter un point après le point 1' }).click();
  await expect(points.locator('[data-tube-points-title]')).toHaveText(/Points de passage \(\d+\)/);
  const more = (await path(view)).length;
  expect(more).toBeGreaterThanOrEqual(4);
  await points.getByRole('button', { name: 'Retirer le point 2' }).click();
  await expect.poll(async () => (await path(view)).length).toBe(more - 1);

  // A water pipe ending on the fire pipe's vertical part: a tee, joined square to it.
  await page.keyboard.press('Escape');
  await left.locator('[data-catalog-route="pipe:eau"]').click();
  const top = host.at(-1)!;
  const [start, joint] = await screen(view, [[1.2, 0, -1.5], [top[0]!, 0.6, top[2]!]]);
  await page.mouse.click(start![0], start![1]);
  await page.mouse.click(joint![0], joint![1]);
  await expect(page.locator('[data-window="routes"]')).toContainText('Raccordé au tuyau « tuyau-1 »');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-2');
  const branch = await path(view);
  const end = branch.at(-1)!;
  expect(end).toHaveLength(3);
  expect(end[0]).toBeCloseTo(top[0]!, 3);
  expect(end[2]).toBeCloseTo(top[2]!, 3);
  // The last part runs square to the vertical host: level.
  expect(branch.at(-2)![1]).toBeCloseTo(end[1]!, 3);
});
