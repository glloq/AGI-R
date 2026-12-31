// Lots MAINS-7 et 8 : une vanne tourne tant que E est tenu ; G court pose, G maintenu lance.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

const SHELL = ['floor', 'ceiling', 'west', 'east', 'north', 'south'];
/** The empty shell of the grip room, R-01 facing −z. */
function room(things: readonly object[]) {
  const base = fixtureRoom('salles/grip') as ReturnType<typeof fixtureRoom> & { entities: { id: string }[] };
  return { ...base, spawn: [0, 0, 2], spawnHeading: 0, settings: { robotModes: { allowed: ['tall'] } }, links: [], entities: [...base.entities.filter(item => SHELL.includes(item.id)), ...things] };
}

test('G court pose l’objet, G maintenu le lance', async ({ page }) => {
  await openTestRoom(page, room([{ id: 'balle', label: 'Balle', color: '#cc9933', solid: false, grippable: true, position: [0, 0.04, 1.7], size: [0.08, 0.08, 0.08] }]));
  const canvas = page.locator('canvas[data-robot-model]');
  await page.locator('[data-spot="grip:balle"]').click();
  const drop = page.locator('[data-spot="drop:balle"]'), toss = page.locator('[data-spot="throw:balle"]');
  await expect(toss).toBeVisible();
  await page.keyboard.press('g');
  await expect(drop).toHaveCount(0);
  // Put down, it is right there to take again.
  await page.locator('[data-spot="grip:balle"]').click();
  await expect(drop).toBeVisible();
  await page.keyboard.down('g');
  await expect(canvas).toHaveAttribute('data-throw-charge', '1.00');
  await page.keyboard.up('g');
  // Thrown, it is out of reach.
  await expect(drop).toHaveCount(0);
  await expect(canvas).toHaveAttribute('data-throw-charge', 'off');
  await expect(page.locator('[data-spot="grip:balle"]')).toHaveCount(0);
});

test('E maintenu tourne la vanne jusqu’à sa butée, T la ramène', async ({ page }) => {
  await openTestRoom(page, room([{ id: 'vanne', label: 'Vanne', color: '#c0392b', solid: false, position: [0, 0.36, 1.65], size: [0.3, 0.3, 0.1], model: 'handwheel', mechanism: { type: 'crank', axis: 'z', stops: 8, perTurn: 8, ends: true } }]));
  const status = page.locator('[data-status]');
  await expect(page.locator('[data-spot="use:vanne"]')).toBeVisible();
  // Held 3.5 s of the game, not of the clock: a slow runner draws, and turns, fewer steps a second.
  const ticks = async () => Number(await page.locator('canvas[data-robot-model]').getAttribute('data-simulation-ticks'));
  const start = await ticks();
  await page.keyboard.down('e');
  await expect.poll(ticks, { timeout: 60_000 }).toBeGreaterThan(start + 105);
  await page.keyboard.up('e');
  await page.keyboard.press('e');
  await expect(status).toContainText('En butée');
  await page.keyboard.press('t');
  await expect(status).not.toContainText('En butée');
});

test('une chaise se prend, se tourne par ses boutons, R et T, et se repose', async ({ page }) => {
  const block = (id: string, label: string, model: string, x: number, z: number, size: readonly [number, number, number], mass: number) => ({
    id, label, color: '#aa8855', solid: true, grippable: true, model, position: [x, size[1] / 2, z], size, mechanism: { type: 'push-block', weight: mass }, physics: { mass, gravity: true },
  });
  const level = room([block('chaise', 'Chaise', 'meeting-chair', 0, 1.45, [0.55, 0.85, 0.55], 6), block('carton', 'Carton', 'cardboard-box', 0, 0.2, [0.4, 0.3, 0.3], 3)]);
  await openTestRoom(page, { ...level, settings: { robotModes: { allowed: ['tall', 'humanoid'], start: 'humanoid' } } });
  await page.locator('[data-spot="grip:chaise"]').click();
  await expect(page.locator('[data-spot="drop:chaise"]')).toBeVisible();
  // A button each way, and the keys.
  await page.locator('[data-spot="turn-right:chaise"]').click();
  await page.keyboard.press('r');
  await expect(page.locator('[data-spot="turn-left:chaise"]')).toBeVisible();
  await page.keyboard.press('g');
  await expect(page.locator('[data-spot="grip:chaise"]')).toBeVisible();
});

test('la molette règle la force du lancer pendant que G est tenu', async ({ page }) => {
  await openTestRoom(page, room([{ id: 'balle', label: 'Balle', color: '#cc9933', solid: false, grippable: true, position: [0, 0.04, 1.7], size: [0.08, 0.08, 0.08] }]));
  const canvas = page.locator('canvas[data-robot-model]');
  await page.locator('[data-spot="grip:balle"]').click();
  await expect(page.locator('[data-spot="drop:balle"]')).toBeVisible();
  await canvas.hover({ position: { x: 40, y: 300 } });
  await page.keyboard.down('g');
  await expect(canvas).toHaveAttribute('data-throw-charge', '1.00');
  for (let i = 0; i < 21; i++) await page.mouse.wheel(0, -100);
  await expect(canvas).toHaveAttribute('data-throw-charge', '1.00');
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 100);
  // It stays there: no more coming and going.
  await expect(canvas).toHaveAttribute('data-throw-charge', '0.80');
  await page.waitForTimeout(1500);
  await expect(canvas).toHaveAttribute('data-throw-charge', '0.80');
  await page.keyboard.up('g');
  await expect(canvas).toHaveAttribute('data-throw-charge', 'off');
  await expect(page.locator('[data-spot="grip:balle"]')).toHaveCount(0);
});
