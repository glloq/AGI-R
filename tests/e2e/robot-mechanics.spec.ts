import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('le jeu lit les sons R-01 sur les gestes acceptés et une vraie vitesse de chenilles', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/modes'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-mechanics-ready', 'true');
  await canvas.focus();
  await page.keyboard.press('h');
  await expect(canvas).toHaveAttribute('data-robot-mechanics', /:neckOut$/);
  await page.keyboard.press('Digit3');
  await expect(canvas).toHaveAttribute('data-robot-mechanics', /:stand$/);
  const once = await canvas.getAttribute('data-robot-mechanics');
  await page.keyboard.press('Digit3');
  await expect(canvas).toHaveAttribute('data-robot-mechanics', once!);
  await page.keyboard.press('Space');
  await expect(canvas).toHaveAttribute('data-robot-mechanics', /:jump$/);
  await page.keyboard.press('Digit2');
  await expect(canvas).toHaveAttribute('data-robot-mechanics', /:down$/);
  await page.keyboard.down('KeyW');
  try {
    await expect(canvas).toHaveAttribute('data-recorded-track-motor', 'true');
  } finally { await page.keyboard.up('KeyW'); }
});
