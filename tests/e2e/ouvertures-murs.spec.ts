// Ouvertures dans les murets et les cloisons (question 3192, docs/206) : un portillon, une fente, une
// cloison percée, réglés dans l'inspecteur du mur choisi.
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

test('un muret reçoit un portillon puis une fente, une cloison reçoit un passage bas', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]'), left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'low-wall');
  await left.locator('[data-catalog-route="barrier:muret-brique"]').click();
  const window = page.locator('[data-route-panel]'), box = window.locator('[data-wall-openings]');
  await expect(box).toBeHidden();
  for (const [x, y] of await screen(view, [[-2.6, 0, 3], [1, 0, 3]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(box).toBeVisible();
  await box.locator('[data-opening-add="gate"]').click();
  await expect(box.locator('[data-opening]')).toHaveCount(1);
  await expect(box.locator('[data-opening="0"] b')).toHaveText('1. Portillon');
  await expect(box.locator('[data-opening-gate="0"]')).toBeChecked();
  await box.locator('[data-opening-add="slot"]').click();
  await expect(box.locator('[data-opening="1"] b')).toHaveText('2. Fente');
  await box.locator('[data-opening-field="1:width"]').fill('40');
  await box.locator('[data-opening-field="1:width"]').press('Enter');
  await expect(box.locator('[data-opening-field="1:width"]')).toHaveValue('40');
  await page.screenshot({ path: test.info().outputPath('muret-ouvert.png') });
  // Its gate goes with it, and comes back with Ctrl+Z.
  await box.locator('[data-opening-gate="0"]').uncheck();
  await expect(box.locator('[data-opening="0"] b')).toHaveText('1. Passage');
  await page.keyboard.press('Control+z');
  await expect(box.locator('[data-opening="0"] b')).toHaveText('1. Portillon');
  await box.locator('[data-opening-remove="1"]').click();
  await expect(box.locator('[data-opening]')).toHaveCount(1);
  await page.keyboard.press('Escape');

  // An interior wall across the hall, opened at its foot.
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-mode="partition"]').click();
  const [[ax, ay], [bx, by]] = await screen(view, [[-2.4, 0, 4.4], [0.6, 0, 4.4]]) as [[number, number], [number, number]];
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
  const inner = side.locator('[data-room-openings]');
  await expect(inner.locator('[data-opening-add="crawl"]')).toBeVisible();
  await inner.locator('[data-opening-add="crawl"]').click();
  await expect(inner.locator('[data-opening="0"] b')).toHaveText('1. Passage bas');
  await inner.locator('[data-opening-gate="0"]').check();
  await expect(inner.locator('[data-opening="0"] b')).toHaveText('1. Portillon');
  await page.screenshot({ path: test.info().outputPath('cloison-ouverte.png') });
});
