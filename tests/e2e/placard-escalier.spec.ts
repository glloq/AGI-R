// Placard sous un escalier (docs/255) : sa porte basse se déplace comme un objet, d'un mur du placard à l'autre.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('placard sous l’escalier : la porte passe du bout à un côté, puis à l’autre', async ({ page }) => {
  const fixture = fixtureRoom('salles/placard-escalier');
  const door = (fixture.entities as { id: string; position: [number, number, number] }[]).find(item => item.id === 'plan-stairs-a-porte')!;
  await openTestRoom(page, fixture, { edit: true });
  await selectEntity(page, door.id);
  await page.locator('details').filter({ has: page.locator('[data-edit-position]') }).evaluateAll(boxes => boxes.forEach(box => { (box as HTMLDetailsElement).open = true; }));
  const field = page.locator('[data-edit-position]');
  const at = async (axis: number) => Number(await field.nth(axis).inputValue());
  const put = async (axis: number, value: number) => {
    await field.nth(axis).fill(String(value));
    await field.nth(axis).press('Enter');
  };
  expect([await at(0), await at(2)]).toEqual([door.position[0], door.position[2]]);
  // Drawn back under the flight (60 cm each side): into one of its sides, then across into the other.
  await put(0, door.position[0] - 1.6);
  await expect.poll(async () => Math.abs(await at(2) - door.position[2])).toBeGreaterThan(0.5);
  expect(await at(0)).toBeCloseTo(door.position[0] - 1.6, 1);
  const side = Math.sign(await at(2) - door.position[2]);
  await put(2, door.position[2] - side * 0.7);
  await expect.poll(async () => (await at(2) - door.position[2]) * side).toBeLessThan(-0.5);
});
