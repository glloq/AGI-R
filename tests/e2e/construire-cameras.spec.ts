// Lot CM-1 (greg 2026-12-12) : une caméra choisie montre ses angles dans la vue 3D et se règle sur
// deux schémas de l’inspecteur (dessus : portée et balayage ; côté : inclinaison et haut-bas).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('caméra : arcs dans la vue, schémas de l’inspecteur, poignées qui règlent (CM-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await selectEntity(page, 'camera-corridor-1-camera');
  // Its field, sweep and tilt drawn in the view.
  await expect.poll(async () => Number(await view.getAttribute('data-camera-aims'))).toBeGreaterThan(20);
  // Its cone is drawn in the Lab, down to the floor and the walls (OUTILS-3, note 39).
  await expect.poll(async () => Number(await view.getAttribute('data-view-cones'))).toBeGreaterThan(0);
  const section = page.locator('[data-camera-section]');
  await expect(section.locator('[data-camera-top]')).toBeVisible();
  await expect(section.locator('[data-camera-side]')).toBeVisible();
  await expect(section.locator('[data-camera-top-caption]')).toContainText('Portée');
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('camera.png') });

  // The white handle above: dragged to the left, the camera looks to its left.
  const aim = section.locator('[data-camera-handle="aim"]');
  const box = (await section.locator('[data-camera-top]').boundingBox())!;
  const start = (await aim.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('[data-camera-top-caption]')).toContainText('à gauche');
  // A sweep end brought to the middle: a fixed camera.
  const sweep = page.locator('[data-camera-handle="sweep-left"]');
  const end = (await sweep.boundingBox())!;
  const middle = (await page.locator('[data-camera-handle="aim"]').boundingBox())!;
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2);
  await page.mouse.down();
  await page.mouse.move(middle.x + middle.width / 2, middle.y + middle.height / 2 + 12, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('[data-camera-top-caption]')).toContainText('fixe');
  // From the side: the tilt limited while it follows R-01.
  await page.locator('[data-camera-limit-tilt]').check();
  await expect(page.locator('[data-camera-handle="tilt-up"]')).toBeVisible();
  await expect(page.locator('[data-camera-side-caption]')).toContainText('en suivant R-01');
  await page.screenshot({ path: test.info().outputPath('camera-fixe.png') });
});
