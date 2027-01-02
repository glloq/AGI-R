// PORTES-2 (greg, 2027-01-01) : « Portes et trappes » ne vise que ce qui se voit. Avec « Étage seul »,
// un mur caché de l'étage du dessus prenait le clic, et la porte se posait là où rien ne se montre.
import { expect, test, type Locator } from '@playwright/test';
import { storeyElevation } from '../../src/content/floor-plan-storeys';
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

test('Portes : avec « Étage seul », le clic passe les murs cachés et pose sur celui qui se voit', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  const room = fixtureRoom('salles/etages');
  const up = storeyElevation(room.floorPlan as Parameters<typeof storeyElevation>[0], 1);
  await openTestRoom(page, room, { edit: true, atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'doors');
  const items = page.locator('[data-door-side] [data-door-tool-item]');
  // Every wall drawn, none cut: only « Étage seul » decides.
  const cutaway = page.locator('[data-aid="cutaway"]');
  if (await cutaway.getAttribute('aria-pressed') === 'true') await cutaway.click();
  await page.locator('[data-aid="storey"]').click();
  await expect(page.locator('[data-aid="storey"]')).toHaveAttribute('data-storey', '0');

  // The north wall of the ground floor, behind the storey above that is not drawn.
  await page.mouse.click(...await screen(view, [2, 1.9, -2.5]));
  await expect(items).toHaveCount(1);
  await expect(view).toHaveAttribute('data-edit-selection', /^plan-door-/);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/portes-seul.png` });
  const ground = (await items.first().getAttribute('data-door-tool-item'))!;

  // On the storey above, the same opening is no longer under the pointer: another one is added there.
  await page.locator('[data-aid-storey]').selectOption('1');
  await expect(page.locator('[data-aid="storey"]')).toHaveAttribute('data-storey', '1');
  await page.mouse.click(...await screen(view, [-1, up + 1.9, -2.5]));
  await expect(items).toHaveCount(2);
  await expect(view).toHaveAttribute('data-edit-selection', /^plan-door-/);
  expect(await view.getAttribute('data-edit-selection')).not.toBe(`plan-door-${ground}`);
});
