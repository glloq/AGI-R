// Lot EXTRUDE-1 (docs/137, greg 2026-12-22 « se mettre sur une face et extruder la face pour créer
// un autre conduit ») : dans Outils › Conduits, la face visée s'allume ; un bout tiré allonge le
// conduit, un côté tiré y branche un autre conduit, raccordé.
import { expect, test, type Locator, type Page } from '@playwright/test';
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

/** The pointer over a point of the world: which face of a duct lights there. */
async function faceAt(page: Page, view: Locator, at: readonly [number, number, number]) {
  const [[x, y]] = await screen(view, [at]) as [[number, number]];
  await page.mouse.move(x, y, { steps: 3 });
  await page.waitForTimeout(80);
  return { x, y, face: await view.getAttribute('data-duct-face') };
}

test('Conduits : un bout tiré allonge le conduit, un côté tiré y branche un conduit (EXTRUDE-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  // Along Z in the hall, beside « conduit-1 » (x 0, z 3 to −2): its end at z 4 and its side at x −1,65 face the camera.
  const [a, b] = await screen(view, [[-2, 0, 0.8], [-2, 0, 4]]);
  await page.mouse.click(a![0], a![1]);
  await page.mouse.click(b![0], b![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-points', '-2 0.8,-2 4');

  // Its end: the opening lights, pulled 1,2 m further out the duct is longer (one undo step).
  const end = await faceAt(page, view, [-1.8, 0.08, 4]);
  expect(end.face).toBe('conduit-2:end:1');
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/ex-1-survol-bout.png' });
  const [[tx, ty]] = await screen(view, [[-1.8, 0.08, 5.2]]) as [[number, number]];
  await page.mouse.down();
  await page.mouse.move(tx, ty, { steps: 8 });
  await expect(view).toHaveAttribute('data-duct-pull', '1.2');
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/ex-2-tire-bout.png' });
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-points', '-2 0.8,-2 5.2');

  // Its side toward « conduit-1 », in the middle: pulled 1,2 m out, a branch joined to it.
  const side = await faceAt(page, view, [-1.65, 0.15, 2.5]);
  expect(side.face).toBe('conduit-2:side:0');
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/ex-3-survol-cote.png' });
  const [[sx, sy]] = await screen(view, [[-0.8, 0.15, 2.5]]) as [[number, number]];
  await page.mouse.down();
  await page.mouse.move(sx, sy, { steps: 8 });
  await expect(view).toHaveAttribute('data-duct-pull', '1.2');
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/ex-4-tire-cote.png' });
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-points', '-0.8 2.5,-2 2.5');
  await expect(left.locator('[data-duct-message]')).toContainText('Branche posée');
  if (process.env.SHOTS) {
    await page.mouse.move(1500, 900);
    await page.waitForTimeout(600);
    await page.screenshot({ path: '/tmp/ex-5-branche.png' });
  }
});
