import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('sans projecteur, un clic sur la vignette agrandit la dernière photo, Échap la range (docs/198)', async ({ page }) => {
  test.setTimeout(120_000);
  const room = fixtureRoom('salles/lampe');
  await openTestRoom(page, { ...room, settings: { ...(room.settings as object | undefined), capabilities: { camera: 'start', projector: 'off' } } }, { start: 'sandbox' });
  await page.keyboard.press('KeyQ');
  await expect(page.locator('[data-robot-shutter]')).toBeVisible();
  await page.locator('[data-robot-shutter]').click();
  await page.locator('[data-photo-slot="last"]').click();
  const large = page.locator('[data-photo-enlarged]');
  await expect(large.locator('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(large).toHaveCount(0);
});
