import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

/**
 * Workshop capsule of R-01 (ADR 0148): the level starts with R-01 closed in it, the picture facing
 * it; it opens by itself as soon as the level plays (lot BUGS-1, greg 2026-12-16: no click to wait
 * for), then R-01 drives out down its ramp.
 * Its drawing comes on demand (capsule-visual.ts).
 */
const position = async (page: import('@playwright/test').Page) => {
  const text = await page.locator('canvas[data-robot-model]').getAttribute('data-robot-position') ?? '';
  return text.split(',').map(Number);
};

test('départ dans la capsule : ouverture toute seule, sortie par la rampe', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capsule'));
  const status = page.locator('[data-status]');
  // No prompt to click: the capsule opens by itself, R-01 still inside.
  await expect(status).not.toHaveText(/Cliquez pour commencer/);
  const start = await position(page);
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/capsule-ouverture.png` });
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await position(page))[2]!, { timeout: 20_000 }).toBeGreaterThan(start[2]! + 0.9);
  await page.keyboard.up('ArrowUp');
  if (process.env.AGI_R_SHOTS) {
    await page.keyboard.down('ArrowDown');
    await page.waitForTimeout(250);
    await page.keyboard.up('ArrowDown');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/capsule-ouverte.png` });
  }
});

test('la capsule s’ouvre toute seule, sans clic ni touche', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capsule'));
  const status = page.locator('[data-status]');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-capsule-auto-open', 'true');
  await expect(status).not.toHaveText(/Cliquez pour commencer/);
  // Nothing pressed: once open, the status line is back to the usual one.
  await expect(status).not.toHaveText(/Ouverture de la capsule/, { timeout: 20_000 });
});

test('capsule ouverte en façade : sortie en vue robot, tête repliée, puis R-01 se redresse', async ({ page }) => {
  // The start capsule opening only at the front, and a level that allows both tanks (ADR 0150).
  const room = fixtureRoom('salles/capsule') as { title: string; entities: { id: string; mechanism?: { opening?: string } }[]; settings?: Record<string, unknown> };
  room.entities.find(item => item.id === 'capsule-depart')!.mechanism!.opening = 'facade';
  room.settings = { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall' } };
  await openTestRoom(page, room);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  const start = await position(page);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await position(page))[2]!, { timeout: 20_000 }).toBeGreaterThan(start[2]! + 1.1);
  await page.keyboard.up('ArrowUp');
  // Out of the capsule: standing again (« Se relever à la sortie », CX-2), the view of before
  // (behind R-01) comes back.
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
});

test('capsule ouverte en façade, « Se relever à la sortie » décoché : R-01 reste replié, vu par ses yeux (CX-2)', async ({ page }) => {
  const room = fixtureRoom('salles/capsule') as { title: string; entities: { id: string; mechanism?: { opening?: string; standUp?: boolean } }[]; settings?: Record<string, unknown> };
  const capsule = room.entities.find(item => item.id === 'capsule-depart')!.mechanism!;
  capsule.opening = 'facade';
  capsule.standUp = false;
  room.settings = { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall' } };
  await openTestRoom(page, room);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  const start = await position(page);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await position(page))[2]!, { timeout: 20_000 }).toBeGreaterThan(start[2]! + 1.1);
  await page.keyboard.up('ArrowUp');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
});

test('ROBOT-2 : capsule ouverte en grand, R-01 se déplie dedans, sons de démarrage, caméra qui glisse lentement', async ({ page }) => {
  // The capsule at its size of today (CA-4): the tall tank does not fit closed, R-01 starts folded.
  const room = fixtureRoom('salles/capsule') as { title: string; entities: { id: string; position: number[]; size: number[] }[]; settings?: Record<string, unknown> };
  const capsule = room.entities.find(item => item.id === 'capsule-depart')!;
  capsule.size = [0.57, 0.48, 0.6];
  capsule.position = [capsule.position[0]!, 0.24, capsule.position[2]!];
  room.settings = { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall' } };
  await openTestRoom(page, room);
  const canvas = page.locator('canvas[data-robot-model]');
  const start = await position(page);
  // The lid up, R-01 stands into its start mode while still in the capsule, in the opening's shot.
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active', { timeout: 20_000 });
  await expect(canvas).toHaveAttribute('data-start-sounds', 'capsule-open robot-unfold');
  expect(Math.abs((await position(page))[2]! - start[2]!)).toBeLessThan(0.05);
  await expect(canvas).toHaveAttribute('data-view-mode', 'cinematic');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/capsule-deplie.png` });
  // Out of the capsule: the camera glides from the shot to behind R-01, then it is ready.
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await position(page))[2]!, { timeout: 20_000 }).toBeGreaterThan(start[2]! + 0.9);
  await page.keyboard.up('ArrowUp');
  await expect(canvas).toHaveAttribute('data-start-sounds', 'capsule-open robot-unfold robot-ready');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
});

test('Complexe : on voit la porte finir de se lever quand le trait vert laisse voir le jeu, puis la capsule s’allume', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  const canvas = page.locator('canvas[data-robot-model]');
  const run = async (ms: number) => { for (let i = 0; i < ms; i += 50) await page.clock.runFor(50); };
  // The door's run and the lamp's power (`data-capsule-start`), while the boot plays.
  const state = async () => (await canvas.getAttribute('data-capsule-start') ?? '0:0').split(':').map(Number) as [number, number];
  await expect.poll(async () => {
    await run(50);
    return page.locator('.eyes-boot').getAttribute('data-phase', { timeout: 500 }).catch(() => null);
  }, { timeout: 60_000, intervals: [20] }).toBe('open');
  // The green line splits: the door is on its way, the capsule dark.
  let [door, lamp] = await state();
  expect(door).toBeGreaterThan(0.15);
  expect(lamp).toBe(0);
  // The picture is there: the door, half-way, still rises before R-01's eyes.
  await run(300);
  [door, lamp] = await state();
  expect(door).toBeGreaterThan(0.35);
  expect(door).toBeLessThan(0.75);
  expect(lamp).toBe(0);
  await run(900);
  [door] = await state();
  expect(door).toBe(1);
  // R-01 is free while the light still rises.
  await run(1200);
  await expect(canvas).toHaveAttribute('data-robot-boot', 'done');
  [, lamp] = await state();
  expect(lamp).toBeGreaterThan(0.05);
});
