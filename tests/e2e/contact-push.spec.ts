// Poussée au contact (ADR 0086) : R-01 roule contre la caisse et la pousse sur la plaque ; les
// cartes d'ombre ne se redessinent qu'au plus cinq fois par seconde pendant la poussée.
import { expect, test } from '@playwright/test';
import { fixtureRoom, followSignals, openTestRoom, robotPosition, signalState, untilPlayable } from './helpers';

test('poussee : la caisse avance devant R-01 jusqu’à la plaque, ombres à 5 images/s au plus', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/poussee'), { start: 'sandbox' });
  await untilPlayable(page);
  await followSignals(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  const start = await robotPosition(page);
  const redraws = async () => Number(await canvas.getAttribute('data-shadow-redraws') ?? 0);
  // Straight ahead (north): 1 s to reach the crate, then it is pushed.
  await page.keyboard.down('w');
  let during = 0;
  try {
    await page.clock.runFor(1000);
    const before = await redraws();
    await page.clock.runFor(2000);
    during = await redraws() - before;
    for (let elapsed = 0; elapsed < 6000 && await signalState(page, 'plaque') !== 'actif'; elapsed += 200) await page.clock.runFor(200);
  } finally {
    await page.keyboard.up('w');
  }
  await expect.poll(() => signalState(page, 'plaque')).toBe('actif');
  // Slowed down while pushing: far less than 1.3 m/s over the run.
  const end = await robotPosition(page);
  expect(start.z - end.z).toBeGreaterThan(1.5);
  // 2 s of pushing: at most 5 redraws a second (11 with the frame boundaries), far fewer than the frames drawn.
  expect(during).toBeLessThanOrEqual(11);
  expect(during).toBeGreaterThanOrEqual(1);
  expect(errors).toEqual([]);
});
