import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('lampe (HJ-1, HJ-3) : 4 m par défaut, F maintenu lance le boost de 8 m, relâché revient à 4 m ; au-delà de 10 s elle surchauffe et s’éteint', async ({ page }) => {
  test.setTimeout(120_000);
  await openTestRoom(page, fixtureRoom('salles/lighting'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  const power = page.locator('[data-lamp-power-button]');
  await expect(canvas).toHaveAttribute('data-lamp-power', 'normal');
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  await expect(power).toHaveText('4 m');
  // F held: the boost while it is held; released: back to 4 m, still lit.
  await page.keyboard.down('f');
  await expect(canvas).toHaveAttribute('data-lamp-power', 'boost');
  await expect(page.getByText(/Lampe boost \(8 m, 10 s au plus\)/)).toBeVisible();
  await expect(power).toHaveAttribute('data-lamp', 'boost');
  await page.keyboard.up('f');
  await expect(canvas).toHaveAttribute('data-lamp-power', 'normal');
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  // The right button held does the same.
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  await page.mouse.down({ button: 'right' });
  await expect(canvas).toHaveAttribute('data-lamp-power', 'boost');
  await page.mouse.up({ button: 'right' });
  await expect(canvas).toHaveAttribute('data-lamp-power', 'normal');
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  // A tap on the button: the boost again, kept on until the lamp overheats.
  await power.click();
  await expect(canvas).toHaveAttribute('data-lamp-power', 'boost');
  await expect(canvas).toHaveAttribute('data-lamp-heat', 'overheated', { timeout: 20_000 });
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'off');
  await expect(power).toHaveAttribute('data-lamp', 'overheat');
  await expect(page.locator('[data-status]')).toContainText('Lampe en surchauffe');
  // F cannot light it again before it has cooled.
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'off');
});
