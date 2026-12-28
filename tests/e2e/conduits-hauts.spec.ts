// CONDUITS-15 (docs/212): from the floor of a tall hall, the floor of a room upstairs, or of a room set
// in the air, is clicked like any other: the duct climbs there and goes through the wall flat.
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

test('Conduits : d’un hall à une pièce d’étage et à une pièce posée en hauteur, d’un clic sur leur sol (CONDUITS-15)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit-haut'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  await expect(side.locator('[data-duct-howto]')).toBeVisible();

  // The floor upstairs is hidden with the ceilings: chosen by its name, it shows and the next click lays on it.
  const [hall, upstairs] = await screen(view, [[-6, 0, 1], [5, 3.16, 1]]);
  await page.mouse.click(hall![0], hall![1]);
  const height = side.locator('[data-duct-draw-height]');
  await expect(height).toContainText('sol « Étage 1 »');
  await height.selectOption('3.16');
  await page.mouse.move(upstairs![0], upstairs![1]);
  await expect(side.locator('[data-duct-draw-slope]')).toContainText('°');
  await page.mouse.click(upstairs![0], upstairs![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-1');
  // It climbs in the hall, then goes flat through the wall.
  await expect(view).toHaveAttribute('data-duct-points', '-6 1,2.55 1,5 1');
  await expect(view).toHaveAttribute('data-duct-levels', '0,3.16,3.16');

  // The room set in the air, seen from above: its floor is clicked, nothing else to set.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Dessus' }).click();
  await page.waitForTimeout(600);
  const [start, perched] = await screen(view, [[0, 0, -1], [-5, 1.5, -4.5]]);
  await page.mouse.click(start![0], start![1]);
  await expect(view).toHaveAttribute('data-duct-draft', '1');
  await page.mouse.click(perched![0], perched![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-points', '0 -1,-5 -1,-5 -4.5');
  await expect(view).toHaveAttribute('data-duct-levels', '0,1.5,1.5');
});
