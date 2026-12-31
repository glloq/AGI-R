// Lot ROBOTS-7 (docs/217) : le trajet d'un robot mobile, tracé à plat, est montré le long de la rampe.
import { expect, test } from '@playwright/test';
import { fixtureRoom, frameSelection, openTestRoom, selectEntity } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

const box = (id: string, position: number[], size: number[], more: object = {}) => ({ id, label: id, solid: true, color: '#7a8088', position, size, ...more });

test('trajet sur une rampe : un seul nom par partie, ses points se choisissent', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = { schemaVersion: fixtureRoom('salles/parcours').schemaVersion, id: 'pente', title: 'Pente', spawn: [-1, 0, -3], links: [], entities: [
    box('sol', [0, -0.1, 0], [16, 0.2, 8]), box('dalle', [5.75, 1.9, 0], [4.5, 0.2, 8]),
    box('rampe', [0, 1, 0], [7, 2, 1], { solid: false, shape: 'ramp', slope: '+x' }),
    box('agv', [4.5, 2.1, 0], [0.6, 0.2, 0.6], { model: 'agv', route: { points: [[-9.5, 0, 0], [-9.5, 0, 1]], mode: 'cycle', speed: 1, dwell: 0 } }),
  ] };
  await openTestRoom(page, room, { atelier: 'construire' });
  await selectEntity(page, 'rampe');
  await frameSelection(page);
  await selectEntity(page, 'agv');
  const sheet = page.locator('[data-mobile-robot="agv"]');
  await expect(sheet).toContainText('Une rampe ou un escalier sur son chemin');
  await expect(page.locator('[data-route-handle]')).toHaveCount(2);
  // One name for the whole part, however many lines draw it over the ramp.
  await expect(page.locator('[data-jump-label^="route-1"]')).toHaveCount(1);
  // A press on a point chooses it, and moves nothing.
  await page.locator('[data-route-handle="1"]').dispatchEvent('pointerdown', { button: 0 });
  await page.mouse.up();
  await expect(page.locator('[data-route-handle="1"]')).toHaveAttribute('data-chosen', '');
  await expect(sheet.locator('[data-route-points="2"]')).toBeVisible();
});
