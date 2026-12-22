// TACTILE-1 (docs/142, greg 2026-12-22) : les actions sont sur les objets, au clic comme au doigt.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('boutons sur les objets : la même action que E, posée sur la cible, cachée panneau ouvert', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/focus'));
  const canvas = page.locator('canvas[data-robot-model]');
  const target = await canvas.getAttribute('data-target');
  const button = page.locator('[data-interact]');
  await expect(button).toHaveCount(1);
  await expect(button).toHaveAttribute('data-spot', `use:${target}`);
  await expect(button.locator('kbd')).toHaveText('E');
  // Inside the view, and a real target for a finger.
  const box = (await button.boundingBox())!;
  const view = (await canvas.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.x).toBeGreaterThanOrEqual(view.x);
  expect(box.x + box.width).toBeLessThanOrEqual(view.x + view.width);
  expect(box.y).toBeGreaterThanOrEqual(view.y);
  // The buttons follow their things when the view turns.
  await page.mouse.move(view.x + view.width * 0.6, view.y + view.height * 0.9);
  await page.mouse.down();
  await page.mouse.move(view.x + view.width * 0.6 + 90, view.y + view.height * 0.9, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await button.boundingBox())!.x - box.x)).toBeGreaterThan(5);
  await button.click();
  await expect(page.locator('dialog.focus-panel')).toBeVisible();
  await expect(page.locator('.action-spot')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(button).toHaveCount(1);
});

test('objet à saisir : « Saisir » sort les bras et prend, le miroir se tourne par ses côtés, « Poser »', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/grip'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-arms', 'in');
  await page.locator('[data-spot^="grip:"]').click();
  await expect(canvas).toHaveAttribute('data-robot-arms', 'out');
  const drop = page.locator('[data-spot^="drop:"]');
  await expect(drop).toBeVisible();
  await page.locator('[data-spot^="turn-right:"]').click();
  await expect(page.locator('[data-status]')).toContainText('(15°)');
  await page.locator('[data-spot^="turn-left:"]').click();
  await expect(page.locator('[data-status]')).toContainText('(0°)');
  await drop.click();
  await expect(drop).toHaveCount(0);
});
