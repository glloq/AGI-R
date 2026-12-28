// Lot CONDUITS-17 (docs/117 § 18, greg 2026-12-28) : un conduit part d'un autre partout, tout près de
// ses points et de sa fin, en tirant son côté ou par « Conduit d'ici » ; une pente trop raide pour
// être montée se pose, annoncée « descente seulement ».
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
async function tool(page: Page) {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  return { view, left };
}

test('Conduits : un conduit part d’un autre tout près de sa fin et de ses points (CONDUITS-17)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { view, left } = await tool(page);
  // Quatre points serrés : ses boules et ses « + » couvrent tout le conduit.
  for (const z of [0.8, 1.6, 2.4, 3.2, 4]) await click(page, view, [-2, 0, z]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-points', '-2 0.8,-2 1.6,-2 2.4,-2 3.2,-2 4');

  // À 10 cm de sa fin : la branche sort au plus près, à une paroi du bout.
  await point(page, view, [-1.65, 0.15, 3.9]);
  await expect(view).toHaveAttribute('data-duct-face', 'conduit-2:side:3');
  await page.mouse.down();
  await point(page, view, [-0.8, 0.15, 3.65]);
  await expect(view).toHaveAttribute('data-duct-pull', /1\.[12]/);
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-points', /3\.65,-2 3\.65$/);
  await snap(page);

  // Juste sous un de ses points : le conduit choisi, ses poignées montrées.
  await click(page, view, [-1.65, 0.15, 2]);
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await point(page, view, [-1.65, 0.15, 1.6]);
  await expect(view).toHaveAttribute('data-duct-face', /conduit-2:side:[01]/);
  await page.mouse.down();
  await point(page, view, [-0.8, 0.15, 1.6]);
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-4');
  await expect(view).toHaveAttribute('data-duct-points', /1\.6,-2 1\.6$/);
  await snap(page);

  // « Conduit d'ici » : l'endroit cliqué, le bouton, puis où il va, de l'autre côté.
  await click(page, view, [-1.65, 0.15, 2.8]);
  await page.locator('[data-duct-here="branch"]').click();
  await click(page, view, [-3.4, 0, 2.8]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-5');
  await expect(view).toHaveAttribute('data-duct-points', /^-2 2\.8,-3\.\d+ 2\.8$/);
  await expect(left.locator('[data-duct-message]')).toContainText('Branche posée');
  await page.mouse.move(1500, 900);
  await page.waitForTimeout(400);
  await snap(page);
});

test('Conduits : une pente trop raide se pose, « descente seulement » (CONDUITS-17)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { view, left } = await tool(page);
  await click(page, view, [-2, 0, 4]);
  await left.locator('[data-duct-draw-height]').first().waitFor();
  for (let i = 0; i < 30; i++) await page.keyboard.press('PageUp');
  await point(page, view, [-2, 1.5, 2]);
  await expect(left.locator('[data-duct-draw-slope]')).toContainText('Descente seulement');
  await snap(page);
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-levels', '0,1.5');
  await click(page, view, [-1.65, 0.8, 2.9]);
  await expect(page.locator('[data-duct-down-only]')).toBeVisible();
  await snap(page);
});
