// 3191 (greg 2026-12-28) : un mur choisi dans la vue montre le bas de mur de sa pièce ; ajouté, réglé
// en hauteur, limité à un mur, puis retiré. Posé tout autour, il laisse choisir ce qui est dans la pièce (greg 2027-01-01).
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, fromAbove, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, point: readonly [number, number, number]) {
  await view.evaluate((canvas, value) => { delete canvas.dataset.tubeProbeScreen; canvas.parentElement!.dataset.tubeProbe = value; }, point.join(','));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
}

test('inspecteur : le bas de mur de la pièce, depuis un de ses murs', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Hall (x −3..3, z 0..6), its north wall at z 0 shared with the technical room.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const [x, y] = await screen(view, [1.5, 1.2, 0.05]);
  await page.mouse.click(x, y);
  const box = page.locator('[data-plan-room-wall-bases]:visible').first();
  const summary = box.locator('> summary');
  await expect(summary).toHaveText('Bas de mur aucun');
  await summary.click();
  await box.locator('[data-wall-base-add]').click();
  await expect(summary).toHaveText('Bas de mur 1 m, tous les murs');
  await box.locator('[data-wall-base-height]').selectOption('1.5');
  for (const side of ['south', 'west', 'east']) await box.locator(`[data-wall-base-side="${side}"]`).click();
  await expect(summary).toHaveText('Bas de mur 1,5 m, nord');
  await page.screenshot({ path: test.info().outputPath('bas-de-mur.png') });
  await box.locator('[data-wall-base-remove]').click();
  await expect(summary).toHaveText('Bas de mur aucun');

  // All round again: its box covers the whole room, and a click on the floor still chooses the floor.
  await box.locator('[data-wall-base-add]').click();
  await expect(summary).toHaveText('Bas de mur 1 m, tous les murs');
  await fromAbove(page);
  const [fx, fy] = await screen(view, [2, 0, 4.5]);
  await page.mouse.click(fx, fy);
  await expect(view).toHaveAttribute('data-edit-selection', /^plan-floor-/);
});
