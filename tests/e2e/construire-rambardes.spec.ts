// Lot TR-8 (docs/67) : rambardes, cordons, mains courantes et rail anti-choc choisis en images ;
// le style d'une bordure posée se change dans la fenêtre Tracés, en une étape d'annulation.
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

test('rambardes en images : modèles dessinés, style changé sur place, rail anti-choc proposé (TR-8)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'barrier');

  // Every model is a drawing: the low wall, 9 railings, 4 cords, 3 handrails and the bumper rail.
  const models = left.locator('[data-route-presets] [data-catalog-route^="barrier:"]');
  await expect(models).toHaveCount(19);
  for (const id of ['muret', 'rambarde-vitree', 'rambarde-grillage', 'cordon-chaine', 'main-courante-double', 'anti-choc']) {
    await expect(left.locator(`[data-catalog-route="barrier:${id}"] svg`)).toBeVisible();
  }
  await expect(left.locator('[data-catalog-route="barrier:anti-choc"]')).toHaveAttribute('title', /30 cm/);

  // A glass railing across the room.
  await left.locator('[data-catalog-route="barrier:rambarde-vitree"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, 0.2], [0, 0, 0.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'bordure-1');
  const window = page.locator('[data-route-panel]');
  const styles = window.locator('[data-tube-styles]');
  await expect(styles.locator('[data-tube-style="glass"]')).toHaveAttribute('aria-pressed', 'true');
  const tubes = async () => Number(await view.getAttribute('data-tubes'));
  await expect.poll(tubes).toBeGreaterThan(828);
  const glass = await tubes();

  // Mesh instead of glass: another drawing, one step of undo back.
  await styles.locator('[data-tube-style="mesh"]').click();
  await expect(styles.locator('[data-tube-style="mesh"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(tubes).not.toBe(glass);
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(styles.locator('[data-tube-style="glass"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(tubes).toBe(glass);
});
