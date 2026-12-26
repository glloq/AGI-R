import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ hasTouch: true });

test('sans projecteur, un clic sur la vignette agrandit la dernière photo, les gestes ne zooment qu’elle (docs/198)', async ({ page }) => {
  test.setTimeout(120_000);
  const room = fixtureRoom('salles/lampe');
  await openTestRoom(page, { ...room, settings: { ...(room.settings as object | undefined), capabilities: { camera: 'start', projector: 'off' } } }, { start: 'sandbox' });
  await page.keyboard.press('KeyQ');
  await expect(page.locator('[data-robot-shutter]')).toBeVisible();
  await page.locator('[data-robot-shutter]').click();
  await page.locator('[data-photo-slot="last"]').click();
  const large = page.locator('[data-photo-enlarged]');
  await expect(large.locator('img')).toBeVisible();
  // greg, 2026-12-26: the gestures zoom and move the photo alone, never the page nor the view of the robot.
  const canvas = page.locator('canvas[data-robot-model]');
  const pageZoom = () => page.evaluate(() => [window.visualViewport!.scale, window.innerWidth]);
  const zoom = async () => Number(await large.getAttribute('data-photo-zoom'));
  const before = await pageZoom(), slider = await page.getByRole('slider').first().getAttribute('aria-valuenow');
  const frame = (await large.locator('.photo-enlarged-frame').boundingBox())!, x = frame.x + frame.width / 2, y = frame.y + frame.height / 2;
  const touch = await page.context().newCDPSession(page);
  const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: number[][]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px!, y: py!, id })) });
  await fingers('touchStart', [x - 30, y], [x + 30, y]);
  for (const reach of [45, 60, 75, 90]) await fingers('touchMove', [x - reach, y], [x + reach, y]);
  await fingers('touchEnd');
  // The moves arrive with the next image, late in software rendering.
  await expect.poll(zoom).toBeCloseTo(3, 1);
  const place = () => large.locator('img').evaluate(image => (image as HTMLElement).style.transform);
  const pinched = await place();
  await fingers('touchStart', [x, y]);
  await fingers('touchMove', [x + 40, y + 20]);
  await fingers('touchEnd');
  await expect.poll(place).not.toBe(pinched);
  await page.mouse.move(x, y);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, 200);
  await page.keyboard.up('Control');
  await expect.poll(zoom).toBeLessThan(2.9);
  expect(await pageZoom()).toEqual(before);
  expect(await page.getByRole('slider').first().getAttribute('aria-valuenow')).toBe(slider);
  await expect(canvas).toBeVisible();
  await large.getByRole('button', { name: 'Ranger la photo' }).click();
  await expect(large).toHaveCount(0);
  await page.locator('[data-photo-slot="last"]').click();
  await expect(large).toHaveAttribute('data-photo-zoom', '1.00');
  await page.keyboard.press('Escape');
  await expect(large).toHaveCount(0);
});
