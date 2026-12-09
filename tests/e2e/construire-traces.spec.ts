// Lot C4 (onglet Construire) : points de passage d'un câble ou d'un tuyau tapés, ajoutés et retirés
// depuis la fenêtre « Tracés » ; un tuyau qui finit sur un autre s'y raccorde en té.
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
const path = async (view: Locator) => (await view.getAttribute('data-tube-path'))!.split(';').map(point => point.split(',').map(Number));

test('tracés : points de passage tapés, ajoutés, retirés ; un tuyau raccordé en té sur un autre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();

  // A fire pipe: from the floor to the north wall.
  await left.locator('[data-route-tool="pipe"]').click();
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
  await left.locator('[data-route-tool="pipe"]').click();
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

// Lot TR-1 (docs/60 § 1) : les points se manipulent en 3D dans la vue.
test('tracés : point levé à Maj, glissé à sa hauteur, décalé aux flèches ; « + » glissé ajoute un point', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();
  // A cable on the floor, two points.
  await left.locator('[data-route-tool="cable"]').click();
  await left.locator('[data-catalog-route="cable:cable-sol"]').click();
  for (const [x, y] of await screen(view, [[-1, 0, 0.5], [1, 0, 0.5]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', /cable-\d/);
  const start = await path(view);
  expect(start).toHaveLength(2);
  expect(start[1]).toHaveLength(4);

  // Maj + drag of the second point upwards on screen: it leaves the floor, straight up.
  const [b, above] = await screen(view, [start[1]!.slice(0, 3) as [number, number, number], [start[1]![0]!, 0.6, start[1]![2]!]]);
  await page.mouse.move(b![0], b![1]);
  await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move((b![0] + above![0]) / 2, (b![1] + above![1]) / 2, { steps: 4 });
  await page.mouse.move(above![0], above![1], { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  const lifted = (await path(view))[1]!;
  expect(lifted).toHaveLength(3);
  expect(lifted[0]).toBeCloseTo(start[1]![0]!, 3);
  expect(lifted[2]).toBeCloseTo(start[1]![2]!, 3);
  expect(lifted[1]).toBeGreaterThan(0.4);

  // In the air, a plain drag keeps its height.
  const [from, to] = await screen(view, [lifted as [number, number, number], [lifted[0]! + 0.5, lifted[1]!, lifted[2]! - 0.5]]);
  await page.mouse.move(from![0], from![1]);
  await page.mouse.down();
  await page.mouse.move(to![0], to![1], { steps: 6 });
  await page.mouse.up();
  const glided = (await path(view))[1]!;
  expect(glided).toHaveLength(3);
  expect(glided[1]).toBeCloseTo(lifted[1]!, 3);
  expect(glided[0]).toBeCloseTo(lifted[0]! + 0.5, 1);
  expect(glided[2]).toBeCloseTo(lifted[2]! - 0.5, 1);

  // Arrows nudge the chosen point: 5 cm, Alt 1 cm; Page↑ raises it.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Alt+PageUp');
  await expect.poll(async () => (await path(view))[1]!.join()).toBe([glided[0]! + 0.05, glided[1]! + 0.01, glided[2]!].map(value => Math.round(value * 1e4) / 1e4).join());
  // One step of undo each.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await path(view))[1]![1]).toBeCloseTo(glided[1]!, 3);

  // The blue « + » in the middle of the part, dragged: a third point, where it was let go.
  const now = await path(view);
  const middle: [number, number, number] = [(now[0]![0]! + now[1]![0]!) / 2, (now[0]![1]! + now[1]![1]!) / 2, (now[0]![2]! + now[1]![2]!) / 2];
  const [plus, drop] = await screen(view, [middle, [middle[0], 0, 1.5]]);
  await page.mouse.move(plus![0], plus![1]);
  await page.mouse.down();
  await page.mouse.move(drop![0], drop![1], { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await path(view)).length).toBe(3);
  await expect(page.locator('[data-tube-points-title]')).toHaveText('Points de passage (3)');
});
