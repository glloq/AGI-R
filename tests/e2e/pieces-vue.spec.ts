// PIECES-26 (greg, 2027-01-01 : « quand j'ouvre l'outil ça n'affiche que le premier étage, il ne faudrait
// pas que ça empêche l'édition ; garder les mêmes contrôles ») : ouvrir « Pièces » ne cache rien, chaque
// étage se choisit dans la vue, et seuls les tracés cachent les étages du dessus.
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

test('Pièces : tous les étages restent montrés et se modifient, la vue garde ses contrôles', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  const room = fixtureRoom('salles/etages');
  const up = storeyElevation(room.floorPlan as Parameters<typeof storeyElevation>[0], 1);
  await openTestRoom(page, room, { edit: true, atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const hidden = async () => Number(await view.getAttribute('data-edit-hidden'));
  const aids = page.getByRole('group', { name: 'Aides de la vue' });
  const ceilings = aids.getByRole('button', { name: 'Masquer les plafonds' });
  if (await ceilings.getAttribute('aria-pressed') === 'true') await ceilings.click();
  await expect.poll(hidden).toBe(0);

  // Opened: nothing hidden, on the storey in view.
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side]').first();
  await expect(view).toHaveAttribute('data-room-storey', '0');
  await expect.poll(hidden).toBe(0);

  // A room of the storey above, clicked as it shows: chosen, its storey with it.
  const spot = await screen(view, [3, up, -1.5]);
  await page.mouse.click(...spot);
  await expect(view).toHaveAttribute('data-room-storey', '1');
  await expect(view).toHaveAttribute('data-room-selected', /./);
  await page.keyboard.press('Escape');

  // Drawing on the ground floor takes the storey above away; « Choisir » gives it back, the box keeps it.
  await side.locator('[data-room-storey-pick="0"]').click();
  await expect.poll(hidden).toBe(0);
  await side.locator('[data-room-mode="room"]').click();
  await expect.poll(hidden).toBeGreaterThan(3);
  await side.locator('[data-room-layer="above"]').uncheck();
  await expect.poll(hidden).toBe(0);
  await side.locator('[data-room-layer="above"]').check();
  await side.locator('[data-room-mode="pick"]').click();
  await expect.poll(hidden).toBe(0);

  // The height of the camera leads the tool from storey to storey, as « Étage seul ».
  await page.locator('[data-view-height]').fill(String(up + 0.1));
  await expect(view).toHaveAttribute('data-room-storey', '1');
  const storey = aids.getByRole('button', { name: 'Étage seul' });
  await storey.click();
  await expect.poll(hidden).toBeGreaterThan(3);
  await side.locator('[data-room-storey-pick="0"]').click();
  await expect(storey).toHaveAttribute('data-storey', '0');
  // What « Étage seul » hides is not under the pointer: the same click now takes the ground floor.
  await page.mouse.click(...await screen(view, [3, 0, 1.5]));
  await expect(view).toHaveAttribute('data-room-storey', '0');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/pieces-vue.png` });
  await storey.click();

  // Closed on the storey above, then opened again: still that storey.
  await page.keyboard.press('Escape');
  await side.locator('[data-room-storey-pick="1"]').click();
  await openTool(left, 'doors');
  await openTool(left, 'rooms');
  await expect(view).toHaveAttribute('data-room-storey', '1');
});
