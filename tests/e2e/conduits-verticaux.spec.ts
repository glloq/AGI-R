// Lot CONDUITS-18 (docs/117 § 19, greg 2026-12-28 « faire des conduits vers le haut ou vers le bas ») :
// un clic sur un conduit y met une boule orange ; tirée vers le haut ou vers le bas, elle pose une gaine, et les clics suivants mènent
// le conduit de son bout.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

type At = readonly [number, number, number];
let shot = 0;
const snap = async (page: Page) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${String(++shot).padStart(2, '0')}.png` });
};

async function screen(view: Locator, at: At) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, at.join(','));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
}
async function point(page: Page, view: Locator, at: At) {
  const [x, y] = await screen(view, at);
  await page.mouse.move(x, y, { steps: 3 });
  await page.waitForTimeout(80);
  await snap(page);
}
async function click(page: Page, view: Locator, at: At) {
  await point(page, view, at);
  await page.mouse.down();
  await page.mouse.up();
}
/** La boule orange de l'endroit cliqué, tirée d'autant de mètres (le bouton reste enfoncé). */
async function pull(page: Page, view: Locator, ...by: number[]) {
  await expect(view).toHaveAttribute('data-duct-lift-ball', /,/);
  const [x, y, z] = (await view.getAttribute('data-duct-lift-ball'))!.split(',').map(Number) as [number, number, number];
  await point(page, view, [x, y, z]);
  await page.mouse.down();
  for (const up of by) await point(page, view, [x, y + up, z]);
}
async function tool(page: Page) {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  return { view, left };
}

test('Conduits : une gaine tirée vers le haut, puis une vers le bas (CONDUITS-18)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { view } = await tool(page);
  for (const z of [0.8, 4]) await click(page, view, [-2, 0, z]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await page.keyboard.press('Escape');

  // Un clic sur le conduit, puis la boule tirée d'un mètre vers le haut, et le conduit mené en haut.
  await click(page, view, [-2, 0.1, 1.6]);
  await pull(page, view, 0.5, 1);
  await expect(view).toHaveAttribute('data-duct-lifted', 'top:1');
  await page.mouse.up();
  await snap(page);
  await click(page, view, [0, 1.44, 1.6]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-points', /^-2\.3\d* \S+,\S+ \S+$/);
  await expect(view).toHaveAttribute('data-duct-levels', /^(1\.\d+),\1$/);
  await snap(page);

  // Celui du haut, tiré vers le bas : au-dessus du sol, un conduit mené en bas depuis la gaine.
  await page.keyboard.press('Escape');
  await click(page, view, [-1.2, 1.8, 1.6]);
  await pull(page, view, -0.6, -1.3);
  await expect(view).toHaveAttribute('data-duct-lifted', /^bottom:/);
  await page.mouse.up();
  await snap(page);
  await click(page, view, [-1.1, 0.05, 3.6]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-4');
  await page.mouse.move(1500, 900);
  await page.waitForTimeout(400);
  await snap(page);
  // La gaine appartient au conduit du haut, et mène au nouveau.
  await page.keyboard.press('Escape');
  await click(page, view, [-0.4, 1.8, 1.6]);
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-shafts', /^bottom:.*>conduit-4$/);
  await expect(page.locator('[data-duct-shaft]')).toHaveCount(1);
  await page.waitForTimeout(process.env.SHOTS ? 4000 : 0);
  await snap(page);
});

test('Conduits : le bouton « Vers le bas » rejoint le conduit dessous (CONDUITS-18)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { view, left } = await tool(page);
  // Un conduit à 1,5 m qui passe au-dessus de conduit-1 (x 0).
  await left.locator('[data-duct-start]').selectOption('1.5');
  await click(page, view, [-1.5, 0, 0.5]);
  await click(page, view, [1.5, 1.5, 0.5]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-levels', '1.5,1.5');
  await page.keyboard.press('Escape');
  await click(page, view, [0, 1.85, 0.5]);
  await page.locator('[data-duct-here="down"]').click();
  await expect(view).toHaveAttribute('data-duct-shafts', /^bottom:.*>conduit-1$/);
  await page.waitForTimeout(process.env.SHOTS ? 4000 : 0);
  await snap(page);
  // Retirée d'un clic dans la fiche.
  await page.locator('[data-duct-shaft] [data-duct-fall-remove]').click();
  await expect(view).toHaveAttribute('data-duct-shafts', '');
});
