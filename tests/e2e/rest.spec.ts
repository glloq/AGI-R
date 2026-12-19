// At rest the session loop sleeps between two passes instead of waking at every refresh of the
// screen (docs/engine/11 § 9), and an input wakes it at once.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('repos : la boucle se réveille par passe, pas à chaque rafraîchissement, et la molette la réveille', async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as { __frames: number };
    state.__frames = 0;
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => request(time => { state.__frames++; callback(time); });
  });
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 60_000 });
  // Edit mode: no mood animation of the robot, so nothing draws while nothing is touched.
  await page.locator(hooks.editer).click();
  await expect(canvas).toHaveAttribute('data-render-state', 'idle', { timeout: 30_000 });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(500);

  const frames = () => page.evaluate(() => (window as unknown as { __frames: number }).__frames);
  const perSecond = async () => {
    const before = await frames();
    await page.waitForTimeout(1000);
    return await frames() - before;
  };
  // 20 passes a second, where the screen refreshes 60 times. The catalogue paints its thumbnails
  // one per frame when the editor opens: the loop is judged once they are done.
  await expect.poll(perSecond, { timeout: 45_000, intervals: [200] }).toBeLessThan(35);
  expect(await perSecond()).toBeGreaterThan(10);
  await expect(canvas).toHaveAttribute('data-render-state', 'idle');

  // The view answers an input as before: the wheel moves the camera and a frame is drawn.
  const distance = await canvas.getAttribute('data-orbit-distance');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => canvas.getAttribute('data-orbit-distance'), { timeout: 5000 }).not.toBe(distance);
});
