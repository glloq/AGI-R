// Formes lumineuses (question 3194, docs/206) : cercle, contour de porte et tour de pièce posés d'un clic
// depuis « Lampes », puis réglés dans l'inspecteur.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, point: readonly [number, number, number]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, point.join(','));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
}

test('un cercle puis le tour d’une pièce, posés d’un clic et réglés', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]'), left = page.locator('[data-panel="left"]');
  const path = async () => (await view.getAttribute('data-tube-path'))!.split(';').map(point => point.split(',').map(Number));
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'light');
  await left.locator('[data-equipment-glow="cercle"]').click();
  await page.mouse.click(...await screen(view, [-1, 0, 4]));
  const size = page.locator('[data-tube-shape] [data-light-shape-size]');
  await expect(size).toHaveValue('0.8');
  await size.fill('1.6');
  await size.press('Enter');
  await expect.poll(async () => { const xs = (await path()).map(point => point[0]!); return Math.max(...xs) - Math.min(...xs); }).toBeCloseTo(1.6, 2);
  await page.screenshot({ path: test.info().outputPath('cercle.png') });

  await openTool(left, 'light');
  await left.locator('[data-equipment-glow="tour-piece"]').click();
  await page.mouse.click(...await screen(view, [-1, 0, 2]));
  await expect(page.locator('[data-light-shape-side]')).toHaveCount(4);
  await expect.poll(async () => (await path()).length).toBeGreaterThanOrEqual(9);
  await size.fill('1.2');
  await size.press('Enter');
  await expect.poll(async () => (await path())[0]![1]).toBeCloseTo(1.2, 2);
  await page.locator('[data-light-shape-side="south"]').click();
  await expect(page.locator('[data-light-shape-side="south"]')).toHaveAttribute('aria-pressed', 'false');
  // What is left stays one line: the wall between the two others cannot go.
  await expect(page.locator('[data-light-shape-side="north"]')).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath('tour.png') });
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-light-shape-side="south"]')).toHaveAttribute('aria-pressed', 'true');
});
