// Lot CONDUITS-19 (docs/117 § 20, greg 2026-12-28 « Ok pour les 3 premiers points ») : une gaine tirée à travers le plafond
// jusqu'à l'étage, puis une branche et une gaine tirées d'un conduit en pente.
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
async function tool(page: Page, room: string) {
  await openTestRoom(page, fixtureRoom(room), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  return { view, left };
}


test('Conduits : une gaine tirée jusqu’à l’étage, et le conduit mené là-haut (CONDUITS-19)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { view } = await tool(page, 'salles/conduit-haut');
  for (const x of [3.8, 6.2]) await click(page, view, [x, 0, 1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-1');
  await click(page, view, [5.4, 0.4, 1]);
  await pull(page, view, 1, 2, 2.8);
  await expect(view).toHaveAttribute('data-duct-lifted', /^top:2\.7\d*$/);
  await page.mouse.up();
  await snap(page);
  // Le sol de l'étage se montre : le conduit continue dans la chambre.
  await click(page, view, [5.4, 3.16, -1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0');
  await page.waitForTimeout(process.env.SHOTS ? 3000 : 0);
  await snap(page);
  await page.keyboard.press('Escape');
  // Caché par le sol de l'étage : choisi dans la liste.
  await page.locator('[data-duct-item="conduit-1"]').click();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-1');
  await expect(view).toHaveAttribute('data-duct-shafts', /^top:.*>conduit-2$/);
  await snap(page);
});

test('Conduits : une branche et une gaine tirées d’un conduit en pente (CONDUITS-19)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { view } = await tool(page, 'salles/conduit');
  await click(page, view, [-2.6, 0, 4]);
  await page.locator('[data-duct-draw-height]').selectOption('0.5');
  await click(page, view, [2.6, 0.5, 4]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0.5');

  // Le côté de la pente, tiré vers l'avant : la branche part d'un palier.
  await point(page, view, [1.4, 0.6, 4.34]);
  await expect(view).toHaveAttribute('data-duct-face', 'conduit-2:side:0');
  await page.mouse.down();
  await point(page, view, [1.4, 0.6, 5]);
  await point(page, view, [1.4, 0.6, 5.4]);
  await snap(page);
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await page.waitForTimeout(process.env.SHOTS ? 2000 : 0);
  await snap(page);
  await page.keyboard.press('Escape');

  // Plus haut dans la pente, la boule orange tirée vers le bas : une gaine ouverte.
  await click(page, view, [-0.9, 0.5, 4]);
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-points', /^\S+ \S+(,\S+ \S+){3}$/);
  await pull(page, view, 0.3, 0.7);
  await expect(view).toHaveAttribute('data-duct-lifted', /^top:/);
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-draft', /./);
  await page.keyboard.press('Escape');
  await expect(view).toHaveAttribute('data-duct-shafts', /^top:/);
  await expect(view).toHaveAttribute('data-duct-points', /^\S+ \S+(,\S+ \S+){5}$/);
  await page.waitForTimeout(process.env.SHOTS ? 4000 : 0);
  await snap(page);
});
