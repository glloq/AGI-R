import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

/**
 * Workshop capsule of R-01 (ADR 0148): the level starts with R-01 closed in it, the picture facing
 * it and the prompt on the status line; driving opens it, then R-01 drives out down its ramp.
 * Its drawing comes on demand (capsule-visual.ts).
 */
const position = async (page: import('@playwright/test').Page) => {
  const text = await page.locator('canvas[data-robot-model]').getAttribute('data-robot-position') ?? '';
  return text.split(',').map(Number);
};

test('départ dans la capsule : invite, ouverture à l’avance, sortie par la rampe', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capsule'));
  const status = page.locator('[data-status]');
  await expect(status).toHaveText('Cliquez pour commencer ou avancez avec les commandes de déplacement.');
  const start = await position(page);
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/capsule-fermee.png` });
  // The first move opens it; R-01 does not move while it opens.
  await page.keyboard.down('ArrowUp');
  await expect(status).not.toHaveText(/Cliquez pour commencer/);
  await page.waitForTimeout(300);
  expect((await position(page))[2]).toBeCloseTo(start[2]!, 2);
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

test('le clic ouvre la capsule', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capsule'));
  const status = page.locator('[data-status]');
  await expect(status).toHaveText(/Cliquez pour commencer/);
  const box = (await page.locator('canvas[data-robot-model]').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(status).not.toHaveText(/Cliquez pour commencer/);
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
