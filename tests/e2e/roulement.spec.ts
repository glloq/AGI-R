// Bruit de roulement de R-01 selon le sol (lot MS-4, docs/78) : une seule voix, qui suit le preset
// du sol sous les chenilles et se tait à l'arrêt.
import { expect, test } from '@playwright/test';
import { goTo, untilPlayable } from './helpers';

test('Complexe : en roulant, le sol de l’accueil se fait entendre ; à l’arrêt, plus rien', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  // Out of the start capsule (CX-1), onto the hall's carpet.
  await goTo(page, 2.2, 4);
  await page.clock.runFor(1500);
  await expect(canvas).toHaveAttribute('data-rolling', 'none');
  await expect(canvas).toHaveAttribute('data-motors', '0.00,0.00');
  await page.keyboard.down('w');
  try {
    await page.clock.runFor(600);
    await expect(canvas).toHaveAttribute('data-rolling', /^(concrete|metal|grate|tile|wood|carpet|rubber)$/);
    // SONS-1 (note 59): the two track motors sing while it drives straight, as loud as each other.
    await expect(canvas).toHaveAttribute('data-motors', /^(0\.0[1-9]|0\.[1-9]\d),\1$/);
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(1500);
  await expect(canvas).toHaveAttribute('data-rolling', 'none');
  await expect(canvas).toHaveAttribute('data-motors', '0.00,0.00');
});
