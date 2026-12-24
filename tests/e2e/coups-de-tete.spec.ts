// Lot ACTIONS-1 (note 53 de greg) : R-01 appuie sur ses commandes d'un coup de tête. Le vérin
// télescopique du cou pousse la tête vers le bouton, tournée vers lui ; un code se tape touche par touche.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, untilPlayable } from './helpers';

test('coup de tête : E sur un interrupteur, la tête part vers lui et revient', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await openTestRoom(page, { ...fixtureRoom('salles/lampe'), spawn: [-0.7, 0, 2.95] }, { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-skin', 'beta', { timeout: 20_000 });
  await canvas.focus();
  // Tall tank: the neck stands, the head taps forward from it.
  await page.keyboard.press('2');
  await expect(page.locator('[data-status]')).toContainText('E · Interrupteur de la lampe');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-robot-strikes', '1');
  if (process.env.AGI_R_SAVE_PHOTOS) {
    await page.waitForTimeout(90);
    await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/coup-de-tete.png` });
  }
  // The tap is over within a second: the view rests again.
  await expect(canvas).toHaveAttribute('data-render-state', 'idle', { timeout: 10_000 });
});
