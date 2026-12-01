/** Shared Playwright helpers: robot orientation, approach and waypoint navigation. */
import { expect, type Page } from '@playwright/test';
import { resolveLabScene } from '../../src/content/lab-catalog';

export const east = -Math.PI / 2;
export const west = Math.PI / 2;

export async function face(page: Page, heading: number, paused = false) {
  const canvas = page.locator('canvas[data-robot-model]');
  const error = async () => {
    const angle = Number(await canvas.getAttribute('data-robot-heading')) - heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  const initial = await error();
  if (Math.abs(initial) < 0.17) return;
  const direction = Math.sign(initial);
  // Physical AZERTY Q (rotate left) is KeyA on the US layout used by Playwright.
  const key = direction > 0 ? 'd' : 'KeyA';
  await page.keyboard.down(key);
  try {
    if (paused) {
      // Budget in simulated time, not wall time: slow CI runners render each step more slowly
      // but the robot turns exactly as far per simulated second.
      let remaining = direction * await error();
      for (let elapsed = 0; elapsed < 8000 && remaining >= 0.16; elapsed += 33) {
        await page.clock.runFor(33);
        remaining = direction * await error();
      }
      expect(remaining, `heading ${heading.toFixed(2)}`).toBeLessThan(0.16);
    } else {
      // Budget in simulated time too (4 s of ticks): a slow software renderer (CI) drops ticks,
      // so R-01 turns more slowly in wall time but just as far per simulated second.
      const ticks = async () => Number(await canvas.getAttribute('data-simulation-ticks'));
      const start = await ticks();
      const deadline = Date.now() + 25_000;
      let remaining = direction * await error();
      while (remaining >= 0.16 && await ticks() - start < 120 && Date.now() < deadline) {
        await page.waitForTimeout(20);
        remaining = direction * await error();
      }
      expect(remaining, `heading ${heading.toFixed(2)}`).toBeLessThan(0.16);
    }
  } finally {
    await page.keyboard.up(key);
  }
  if (paused) await page.clock.runFor(233);
  else await page.waitForTimeout(233);
}

/** Turns by short taps until the heading is within `tolerance` (fine aim, e.g. a projection). */
export async function aim(page: Page, heading: number, tolerance = 0.04) {
  const canvas = page.locator('canvas[data-robot-model]');
  const error = async () => {
    const angle = Number(await canvas.getAttribute('data-robot-heading')) - heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  await face(page, heading);
  for (let tries = 0; tries < 60; tries++) {
    const remaining = await error();
    if (Math.abs(remaining) < tolerance) return;
    const key = remaining > 0 ? 'd' : 'KeyA';
    await page.keyboard.down(key);
    await page.waitForTimeout(Math.abs(remaining) > 0.3 ? 120 : 35);
    await page.keyboard.up(key);
    await page.waitForTimeout(90);
  }
  expect(Math.abs(await error()), `heading ${heading.toFixed(2)}`).toBeLessThan(tolerance);
}

export async function approachPrompt(page: Page, heading: number, prompt: string) {
  await face(page, heading);
  await page.keyboard.down('w');
  try {
    // Real time: on a slow software renderer (CI) frames drop ticks and R-01 advances slower.
    await expect(page.locator('[data-status]')).toContainText(prompt, { timeout: 15_000 });
  } finally {
    await page.keyboard.up('w');
  }
}

/** Holds forward on the paused clock until the status shows `prompt`. */
export async function driveUntil(page: Page, prompt: string, limit = 4000) {
  const status = page.locator('[data-status]');
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < limit && !(await status.textContent())?.includes(prompt); elapsed += 100) {
      await page.clock.runFor(100);
    }
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(400);
  await expect(status).toContainText(prompt);
}

export async function robotPosition(page: Page) {
  const [x, , z] = (await page.locator('canvas[data-robot-model]').getAttribute('data-robot-position'))!.split(',').map(Number);
  return { x: x!, z: z! };
}

/**
 * Turns towards a floor point and drives there on the paused clock (waypoint navigation). Each
 * leg stops at the closest approach, then the robot re-aims: small heading errors never add up.
 */
export async function goTo(page: Page, x: number, z: number, limit = 6000) {
  const distance = async () => {
    const here = await robotPosition(page);
    return Math.hypot(x - here.x, z - here.z);
  };
  for (let leg = 0; leg < 4 && await distance() > 0.15; leg++) {
    const start = await robotPosition(page);
    await face(page, Math.atan2(-(x - start.x), -(z - start.z)), true);
    let best = await distance();
    await page.keyboard.down('w');
    try {
      for (let elapsed = 0; elapsed < limit; elapsed += 50) {
        await page.clock.runFor(50);
        const now = await distance();
        if (now < 0.1 || now > best + 0.02) break;
        best = Math.min(best, now);
      }
    } finally {
      await page.keyboard.up('w');
    }
    await page.clock.runFor(400);
  }
  expect(await distance(), `waypoint ${x}, ${z}`).toBeLessThan(0.3);
}

export async function faceTowards(page: Page, x: number, z: number, prompt?: string) {
  const here = await robotPosition(page);
  await face(page, Math.atan2(-(x - here.x), -(z - here.z)), true);
  if (prompt) await expect(page.locator('[data-status]')).toContainText(`E · ${prompt}`);
}

/** Opens the « Réglages » dialog of AGI-R Studio, runs `change`, then closes it. */
export async function settings(page: Page, change: (dialog: ReturnType<Page['getByRole']>) => Promise<unknown>) {
  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Réglages' });
  await change(dialog);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
}

export async function setProfile(page: Page, profile: 'eco' | 'normal' | 'fluid') {
  await settings(page, dialog => dialog.locator('[data-profile]').selectOption(profile));
}

/** Shows the tests panel (simulation, replay, files), closed by default in play. */
export async function openTests(page: Page) {
  const toggle = page.getByRole('button', { name: 'Tests', exact: true });
  if (await toggle.getAttribute('aria-pressed') !== 'true') await toggle.click();
}

/** Opens a scene, or a station of a presentation room (former scene keys), from the menus. */
export async function selectStation(page: Page, key: string) {
  const target = resolveLabScene(key);
  if (!target) throw new Error(`Scène inconnue : ${key}`);
  await page.getByLabel('Scène', { exact: true }).selectOption(target.scene.key);
  if (target.station) await page.getByLabel('Station', { exact: true }).selectOption(target.station);
}

/**
 * Coordinates of a station of a presentation room: tests written for the original setup give
 * its coordinates (`start` is where the robot started there); this maps them to the room, from
 * where the robot starts now. Stations are only translated, never turned.
 */
export async function stationFrame(page: Page, start: readonly [number, number]) {
  const here = await robotPosition(page);
  const dx = here.x - start[0];
  const dz = here.z - start[1];
  return (x: number, z: number): [number, number] => [x + dx, z + dz];
}
