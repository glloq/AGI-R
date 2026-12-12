// Lot OP-12 (docs/61 § 18) : dans l'éditeur, murs, sols, plafonds et affiches fixes sont dessinés
// fusionnés par matériau, comme en jeu ; masquer, couper, effacer ou déplacer un objet reste exact.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

const batched = async (canvas: Locator) => (await canvas.getAttribute('data-edit-batched') ?? '0/0').split('/').map(Number) as [number, number];

test('éditeur : la structure fusionnée suit l’étage seul, l’effacement et le déplacement d’un mur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/etages'), { edit: true, atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const aids = page.getByRole('group', { name: 'Aides de la vue' });
  const ceilings = aids.getByRole('button', { name: 'Masquer les plafonds' });
  if (await ceilings.getAttribute('aria-pressed') === 'true') await ceilings.click();
  await expect(canvas).toHaveAttribute('data-edit-hidden', '0');
  // The walls, floors and ceilings are merged: a few calls for all of them.
  await expect.poll(async () => (await batched(canvas))[1]).toBeGreaterThan(10);
  const [, size] = await batched(canvas);
  const calls = Number(await canvas.getAttribute('data-edit-batch-calls'));
  expect(calls).toBeLessThan(size / 2);
  // Every merged piece is drawn by its batch, except those the view cuts away near the camera.
  const cut = Number(await canvas.getAttribute('data-edit-cutaway') ?? 0);
  await expect.poll(async () => (await batched(canvas))[0]).toBeGreaterThanOrEqual(size - cut);
  const before = (await batched(canvas))[0];
  // « Étage seul »: the hidden storey leaves the batch at once (no rebuild), and comes back.
  const storey = aids.getByRole('button', { name: 'Étage seul' });
  await storey.click();
  await expect.poll(async () => Number(await canvas.getAttribute('data-edit-hidden'))).toBeGreaterThan(3);
  await expect.poll(async () => (await batched(canvas))[0]).toBeLessThan(before);
  await storey.click();
  await storey.click();
  await expect(canvas).toHaveAttribute('data-edit-hidden', '0');
  await expect.poll(async () => (await batched(canvas))[0]).toBe(before);
  // A fixed piece deleted is no longer drawn at once, then the batch is rebuilt without it.
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { edit: true, atelier: 'construire' });
  await expect.poll(async () => (await batched(canvas))[1]).toBeGreaterThan(10);
  await page.waitForTimeout(500);
  const [shown, held] = await batched(canvas);
  await selectEntity(page, 'camera-corridor-1-left');
  await canvas.focus();
  await page.keyboard.press('Delete');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  await expect.poll(async () => (await batched(canvas))[1]).toBe(held - 1);
  expect((await batched(canvas))[0]).toBeLessThanOrEqual(shown - 1);
  // A piece moved (arrow key) is drawn at its new place: rebuilt with it, nothing lost.
  await selectEntity(page, 'camera-corridor-1-right');
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await batched(canvas))[1]).toBe(held - 1);
});
