// CONSTRUIRE-1 (greg's notes 7 and 8, q. 841): G, R, S then an axis and a value, typed over the view.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8')) as unknown;
}

type Saved = { entities: { id: string; position: number[]; size: number[]; angle?: number }[] };

test('saisie façon Blender : « g x 10 », « s y 2 », « r 30 », Échap annule', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await selectEntity(page, 'crate-east');
  await canvas.focus();
  const message = page.locator('[data-edit-message]');
  await page.keyboard.type('gx10');
  await expect(message).toContainText('Déplacer de 10 cm sur X');
  await page.keyboard.press('Enter');
  await expect(message).toContainText('appliqué');
  let crate = ((await downloadRoom(page)) as Saved).entities.find(item => item.id === 'crate-east')!;
  expect(crate.position[0]).toBeCloseTo(2.5, 3);

  await canvas.focus();
  await page.keyboard.type('sy2');
  await page.keyboard.press('Enter');
  crate = ((await downloadRoom(page)) as Saved).entities.find(item => item.id === 'crate-east')!;
  expect(crate.size[1]).toBeCloseTo(1, 3);

  await canvas.focus();
  await page.keyboard.type('r30');
  await expect(message).toContainText('Tourner de 30° autour de Y');
  await page.keyboard.press('Enter');
  crate = ((await downloadRoom(page)) as Saved).entities.find(item => item.id === 'crate-east')!;
  expect(crate.angle).toBe(30);

  // Échap: nothing moves.
  await canvas.focus();
  await page.keyboard.type('gz50');
  await page.keyboard.press('Escape');
  await expect(message).toContainText('Saisie annulée');
  const after = ((await downloadRoom(page)) as Saved).entities.find(item => item.id === 'crate-east')!;
  expect(after.position[2]).toBeCloseTo(crate.position[2]!, 3);
});

test('« Coller à la surface » pose la caisse au sol puis contre le mur, et le cube montre X, Y, Z', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await expect(page.locator('[data-view-axis="x"]')).toHaveText('X');
  await expect(page.locator('[data-view-axis]')).toHaveCount(3);
  await selectEntity(page, 'crate-east');
  // Lifted (« g y 50 ») and moved near the east wall (« g x 50 »), then stuck: on the floor, against the wall (x 3.5).
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.keyboard.type('gy50');
  await page.keyboard.press('Enter');
  await canvas.focus();
  await page.keyboard.type('gx50');
  await page.keyboard.press('Enter');
  await page.locator('[data-edit-stick]').click();
  await expect(page.locator('[data-edit-message]')).toContainText('Collé à la surface');
  const crate = ((await downloadRoom(page)) as Saved).entities.find(item => item.id === 'crate-east')!;
  expect(crate.position[1]).toBeCloseTo(0.25, 3);
  expect(crate.position[0]).toBeCloseTo(3.5 - 0.35, 3);
});
