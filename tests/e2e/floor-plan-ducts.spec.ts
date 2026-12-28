// Conduits de ventilation (PL-10, docs/57 § 2.2), joués : trop bas pour R-01 debout, il y entre
// replié (M) et vu par ses yeux ; en sortant la vue d'avant revient, il reste replié. Depuis le
// 2026-12-12 (greg), les conduits se tracent et se règlent dans la vue 3D (Outils › Architecture › Conduits,
// tests/e2e/construire-conduits.spec.ts) ; le plan 2D les montre seulement.
import { expect, test, type Page } from '@playwright/test';
import { face, faceTowards, fixtureRoom, goTo, openTestRoom, robotPosition, untilPlayable } from './helpers';

/** Turns on the paused clock, in short taps, until R-01 faces (x, z) within `tolerance`. */
async function aimAt(page: Page, x: number, z: number, tolerance = 0.03) {
  const here = await robotPosition(page);
  const heading = Math.atan2(-(x - here.x), -(z - here.z));
  const canvas = page.locator('canvas[data-robot-model]');
  const error = async () => {
    const angle = Number(await canvas.getAttribute('data-robot-heading')) - heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  await face(page, heading, true);
  for (let tries = 0; tries < 40 && Math.abs(await error()) >= tolerance; tries++) {
    const remaining = await error();
    const key = remaining > 0 ? 'd' : 'KeyA';
    await page.keyboard.down(key);
    try {
      await page.clock.runFor(Math.abs(remaining) > 0.15 ? 66 : 16);
    } finally {
      await page.keyboard.up(key);
    }
    await page.clock.runFor(150);
  }
  expect(Math.abs(await error()), 'visée').toBeLessThan(tolerance);
}

test('conduit joué : R-01 debout bute, replié il entre et voit par ses yeux, la vue revient en sortant', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-08T12:00:00Z') });
  await openTestRoom(page, fixtureRoom('salles/conduit'));
  await untilPlayable(page);
  const view = page.locator('canvas[data-robot-model]');
  const attribute = (name: string) => expect.poll(async () => {
    await page.clock.runFor(100);
    return view.getAttribute(name);
  }, { timeout: 30_000 });
  await attribute('data-view-mode').toBe('orbit');
  // The switch opens the hatch at the duct's mouth.
  await goTo(page, 1, 4.2);
  await faceTowards(page, 1.5, 4, 'Ouvre la trappe du conduit');
  await page.keyboard.press('e');
  await page.clock.runFor(1500);
  // Standing up, the duct's roof stops R-01 at the mouth (z = 3).
  await goTo(page, 0, 4.8);
  // Aimed at the middle of the mouth, whatever the waypoint's small error.
  await aimAt(page, 0, 3);
  await page.keyboard.down('w');
  try {
    await page.clock.runFor(2500);
  } finally {
    await page.keyboard.up('w');
  }
  // Not inside: stopped at the mouth, or slid along the outside of the duct.
  const stopped = await robotPosition(page);
  expect(stopped.z > 3 || Math.abs(stopped.x) > 0.3, `debout, hors du conduit (${stopped.x}, ${stopped.z})`).toBe(true);
  await expect(view).toHaveAttribute('data-view-mode', 'orbit');
  // 1: folded up (compact), it goes in, lined up with the mouth again.
  await page.keyboard.press('Digit1');
  await attribute('data-head-height').toBe('-0.10');
  // Folded, the head on the front of the tank: the robot view (ADR 0150).
  await attribute('data-view-mode').toBe('robot');
  await goTo(page, 0, 4.8);
  await aimAt(page, 0, 3);
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < 6000 && (await robotPosition(page)).z > 2; elapsed += 50) await page.clock.runFor(50);
  } finally {
    await page.keyboard.up('w');
  }
  expect((await robotPosition(page)).z).toBeLessThan(2.2);
  await attribute('data-view-mode').toBe('robot');
  // The view cannot be left inside.
  await page.keyboard.press('KeyQ');
  await page.clock.runFor(300);
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/duct-inside.png` });
  // Through the wall and out into the local room.
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < 12000 && (await robotPosition(page)).z > -2.8; elapsed += 50) await page.clock.runFor(50);
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(500);
  expect((await robotPosition(page)).z).toBeLessThan(-2.6);
  // Still folded up: the folded head keeps the robot view (ADR 0150) until the player stands it
  // up; then the view of before comes back.
  await expect(view).toHaveAttribute('data-head-height', '-0.10');
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('Digit2');
  await attribute('data-head-height').toBe('0.02');
  await attribute('data-view-mode').toBe('orbit');
});

test('bouches murales (PL-25) : replié, R-01 entre par le trou encadré de l’atelier et ressort dans la réserve', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  // Two rooms without a door; a duct out of the workshop's north wall (z 0), along it outside, and
  // back in through the store's: both ends on the face of the wall, only their framed hole shows.
  await openTestRoom(page, fixtureRoom('salles/bouche-murale'));
  await untilPlayable(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  const view = page.locator('canvas[data-robot-model]');
  await view.focus();
  await page.keyboard.press('Digit1');
  await page.clock.runFor(800);
  await goTo(page, -2, 1.2);
  await aimAt(page, -2, 0);
  await goTo(page, -2, -1.5);
  await goTo(page, 4, -1.5);
  await goTo(page, 4, 1);
  const here = await robotPosition(page);
  expect(here.x > 2 && here.z > 0.5, `dans la réserve (${here.x}, ${here.z})`).toBe(true);
});
