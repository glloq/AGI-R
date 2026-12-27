// Vue robot : commandes à l'écran, photo gardée en mémoire, tête orientable, saut chargé.
import { expect, test } from '@playwright/test';
import { approachPrompt, face, fixtureRoom, openTestRoom } from './helpers';

test('vue robot : obturateur et zoom, tête penchée, projecteur, photo gardée dans la mémoire photo rouge', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, fixtureRoom('salles/cipher'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-imported-textures', /^[1-9]/);
  await canvas.focus();
  // The red photo memory lies behind the robot, on its right: carried, it lets it keep a photo.
  await expect(canvas).toHaveAttribute('data-photo-memory', 'none');
  await approachPrompt(page, -3 * Math.PI / 4, 'Disquette mémoire photo');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photo-memory', 'ready');
  await face(page, 0);
  // In third person the head follows the camera (within ±90°).
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  const shutter = page.locator('[data-robot-shutter]');
  const projector = page.locator('[data-robot-projector]');
  await expect(shutter).toBeVisible();
  await expect(projector).toBeDisabled();
  // Zoom with the vertical slider under the shutter: a click near its top zooms in, the wheel too.
  const slider = page.locator('[data-robot-zoom]');
  const before = Number(await canvas.getAttribute('data-view-zoom'));
  await slider.hover();
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => Number(await canvas.getAttribute('data-view-zoom'))).toBeLessThan(before);
  const sliderBox = (await slider.boundingBox())!;
  await page.mouse.click(sliderBox.x + sliderBox.width / 2, sliderBox.y + 24);
  await expect.poll(async () => Number(await canvas.getAttribute('data-view-zoom'))).toBeLessThan(16);
  await expect(slider).toHaveAttribute('aria-valuetext', /^[34],\d ×$/);
  // The wheel anywhere on the view zooms out again.
  const view = (await canvas.boundingBox())!;
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2);
  for (let turn = 0; turn < 20; turn++) await page.mouse.wheel(0, 100);
  await expect.poll(async () => Number(await canvas.getAttribute('data-view-zoom'))).toBeGreaterThan(60);
  // The head dial, at the top centre: the head turned to the right shows on it.
  const head = page.locator('[data-robot-head]');
  await expect(head).toBeVisible();
  await expect(head).toHaveAttribute('data-head-aim', '0,0,0');
  await expect(head.locator('.head-rz')).toHaveText('Rz 0°');
  await canvas.focus();
  // V: 5° per press (answer 342).
  for (let press = 0; press < 4; press++) await page.keyboard.press('v');
  await expect.poll(async () => Number((await head.getAttribute('data-head-aim'))!.split(',')[0])).toBeGreaterThan(15);
  await expect(head.locator('.head-rz')).toHaveText(/^Rz \d+° à gauche$/);
  await expect(head).toHaveAttribute('data-turn', 'turned');
  const headBox = (await head.boundingBox())!;
  expect(Math.abs(headBox.x + headBox.width / 2 - (view.x + view.width / 2))).toBeLessThan(4);
  for (let press = 0; press < 4; press++) await page.keyboard.press('n');
  await expect(head).toHaveAttribute('data-head-aim', /^0,/);
  // Lean the head right, then straighten it.
  await page.locator('[data-robot-lean="1"]').click();
  await expect.poll(async () => Number((await canvas.getAttribute('data-head-aim'))!.split(',')[2])).toBeGreaterThan(0.1);
  await page.locator('[data-robot-lean="0"]').click();
  await expect.poll(async () => Number((await canvas.getAttribute('data-head-aim'))!.split(',')[2])).toBe(0);
  // A photo: it fills the « last photo » slot and is the one projected.
  await shutter.click();
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await expect(page.locator('button[data-photo-slot="last"]')).toBeVisible();
  await expect(canvas).toHaveAttribute('data-projected-photo', 'last');
  // Kept in the photo memory: a second slot behind the first.
  await page.locator('[data-photo-memorize]').click();
  await expect(canvas).toHaveAttribute('data-photo-memory', 'kept');
  await expect(page.locator('button[data-photo-slot="memory"]')).toBeVisible();
  await expect(canvas).toHaveAttribute('data-projected-photo', 'memory');
  // A new photo is projected first; a click on the kept one projects it again.
  await shutter.click();
  await expect(canvas).toHaveAttribute('data-photos', '2');
  await expect(canvas).toHaveAttribute('data-projected-photo', 'last');
  // Behind the last photo, the kept one shows on its right and lower edges.
  const kept = page.locator('button[data-photo-slot="memory"]');
  const box = (await kept.boundingBox())!;
  await kept.click({ position: { x: box.width - 10, y: box.height - 6 } });
  await expect(canvas).toHaveAttribute('data-projected-photo', 'memory');
  await projector.click();
  await expect(projector).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  // Corrections of the projected picture: keystone, mirror, back to the plain picture.
  await page.locator('[data-projection-adjust="right"]').click();
  await page.locator('[data-projection-adjust="right"]').click();
  await page.locator('[data-projection-adjust="bottom"]').click();
  await page.locator('[data-projection-adjust="flip-h"]').click();
  await expect(canvas).toHaveAttribute('data-projection-adjust', '0.1,0.05|10');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-view-hud.png` });
  await page.locator('[data-projection-adjust="reset"]').click();
  await expect(canvas).toHaveAttribute('data-projection-adjust', '0,0|00');
  await projector.click();
  await expect(canvas).toHaveAttribute('data-projection', 'off');
  // Back to third person: the controls go, the photo slots stay.
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await expect(shutter).toBeHidden();
  await expect(page.locator('[data-robot-head]')).toBeHidden();
  await expect(page.locator('[data-key-corner="left"]')).toBeHidden();
  await expect(page.locator('button[data-photo-slot="last"]')).toBeVisible();
});

test('vue robot : appareil, zoom et projecteur selon le niveau (caché, cadenas, utilisable)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  // The camera waits for its floppy (known: padlock), the zoom is not known yet (hidden), the projector is a default (usable).
  await openTestRoom(page, fixtureRoom('salles/capacites'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  const shutter = page.locator('[data-robot-shutter]');
  await expect(shutter).toBeVisible();
  await expect(shutter).toHaveAttribute('data-presence', 'locked');
  await expect(shutter).toBeDisabled();
  await expect(shutter.locator('.control-lock')).toBeVisible();
  await expect(page.locator('[data-robot-zoom]')).toBeHidden();
  await expect(page.locator('[data-robot-projector]')).toHaveAttribute('data-presence', 'ready');
  // The PC keys in the lower corners: only what the level allows (no photo key, the lamp is out of order).
  const left = page.locator('[data-key-corner="left"]');
  const right = page.locator('[data-key-corner="right"]');
  await expect(left).toBeVisible();
  // HJ-3: the caps at their place on the keyboard, Z above S.
  await expect(left).toContainText('Avancer');
  const z = (await left.locator('[data-key="Z"]').boundingBox())!;
  const s = (await left.locator('[data-key="S"]').boundingBox())!;
  expect(z.y).toBeLessThan(s.y);
  await expect(right).toContainText('Bras');
  await expect(right).not.toContainText('Photo');
  await expect(right).not.toContainText('Lampe');
  await expect(page.locator('[data-status]')).toHaveText(/^Vue du robot · A · Vue extérieure/);
  const stage = (await page.locator('.stage').boundingBox())!;
  const leftBox = (await left.boundingBox())!;
  const rightBox = (await right.boundingBox())!;
  expect(leftBox.x - stage.x).toBeLessThan(24);
  expect(stage.x + stage.width - (rightBox.x + rightBox.width)).toBeLessThan(24);
  expect(stage.y + stage.height - (leftBox.y + leftBox.height)).toBeLessThan(24);
  // « Réglages » turns them off (kept by the browser), and on again.
  await page.locator('[data-open-settings]').click();
  const box = page.locator('input[data-key-hints]');
  await expect(box).toBeChecked();
  await box.uncheck();
  await expect(left).toBeHidden();
  await box.check();
  await expect(left).toBeVisible();
  await page.keyboard.press('Escape');
  await canvas.focus();
  // No zoom: the wheel leaves the lens as it is.
  const before = await canvas.getAttribute('data-view-zoom');
  const view = (await canvas.boundingBox())!;
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(200);
  await expect(canvas).toHaveAttribute('data-view-zoom', before!);
});

test('saut : un appui = environ 35 cm, deux secondes d’appui = un peu plus haut, sans jauge à l’écran', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, fixtureRoom('salles/photo-lock'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  const height = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[1]);
  const peak = async () => {
    let best = 0;
    for (let i = 0; i < 40; i++) {
      best = Math.max(best, await height());
      await page.waitForTimeout(25);
    }
    return best;
  };
  await page.keyboard.press(' ');
  const hop = await peak();
  expect(hop).toBeGreaterThan(0.25);
  expect(hop).toBeLessThan(0.37);
  await expect.poll(height).toBe(0);
  // Held: nothing on screen but the hull that crouches; released at full charge, a high jump.
  await page.keyboard.down(' ');
  await expect(canvas).toHaveAttribute('data-jump-charge', /^0\./);
  await expect(page.locator('.throw-charge')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-jump-charge', '1.00', { timeout: 15_000 });
  await page.keyboard.up(' ');
  await expect(canvas).toHaveAttribute('data-jump-charge', 'off');
  expect(await peak()).toBeGreaterThan(0.3);
});

test('saut en compact : Espace saute depuis la vue du robot repliée, pas depuis la vue prise debout', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, fixtureRoom('salles/photo-lock'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  const peak = async () => {
    let best = 0;
    for (let i = 0; i < 40; i++) {
      best = Math.max(best, Number((await canvas.getAttribute('data-robot-position'))!.split(',')[1]));
      await page.waitForTimeout(25);
    }
    return best;
  };
  await page.keyboard.press('1');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press(' ');
  expect(await peak()).toBeGreaterThan(0.2);
  // Standing, in the robot view it took: the photo, no jump.
  await page.keyboard.press('2');
  await expect(canvas).not.toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press(' ');
  expect(await peak()).toBeLessThan(0.01);
});
