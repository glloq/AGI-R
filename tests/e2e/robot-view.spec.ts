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
  // Zoom with the ring around the shutter.
  const ring = page.locator('[data-robot-zoom]');
  const before = Number(await canvas.getAttribute('data-view-zoom'));
  await ring.hover({ position: { x: 8, y: 46 } });
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => Number(await canvas.getAttribute('data-view-zoom'))).toBeLessThan(before);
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
  await expect(page.locator('button[data-photo-slot="last"]')).toBeVisible();
});

test('saut chargé : appui court = petit saut, trois secondes d’appui = saut d’environ 45 cm', async ({ page }) => {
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
  expect(hop).toBeGreaterThan(0.02);
  expect(hop).toBeLessThan(0.1);
  await expect.poll(height).toBe(0);
  // Held: the gauge fills, the hull crouches; released at full charge, a high jump.
  await page.keyboard.down(' ');
  await expect(canvas).toHaveAttribute('data-jump-charge', /^0\./);
  await expect(page.locator('.jump-charge')).toBeVisible();
  await expect(canvas).toHaveAttribute('data-jump-charge', '1.00', { timeout: 15_000 });
  await page.keyboard.up(' ');
  await expect(canvas).toHaveAttribute('data-jump-charge', 'off');
  expect(await peak()).toBeGreaterThan(0.3);
});
