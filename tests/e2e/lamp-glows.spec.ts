// Halos des lampes allumées (GR-13, docs/61 § 13) : un seul dessin, qui suit les lampes.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('chaque lampe allumée a son halo, une salle éteinte n’en a aucun', async ({ page }) => {
  const room = fixtureRoom('salles/laboratoire') as { entities: { id: string; mechanism?: { type: string; on?: boolean } }[] } & { title: string };
  const lamps = room.entities.filter(entity => entity.mechanism?.type === 'light' && entity.mechanism.on !== false).length;
  expect(lamps).toBeGreaterThan(2);
  await openTestRoom(page, room);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-lamp-glows', String(lamps));
  // Every lamp off: no glow is drawn (the mesh hides, nothing is written per frame).
  const dark = { ...room, title: 'Laboratoire éteint', entities: room.entities.map(entity => entity.mechanism?.type === 'light' ? { ...entity, mechanism: { ...entity.mechanism, on: false } } : entity) };
  await openTestRoom(page, dark);
  await expect(canvas).not.toHaveAttribute('data-lamp-glows', /[1-9]/);
});

test('le faisceau de la lampe du robot se voit de dehors, pas depuis son œil (GR-14)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/laboratoire'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).not.toHaveAttribute('data-lamp-beam', 'on');
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'on');
  // Robot view (A on an AZERTY keyboard): the camera is at the lamp, the beam would fill the screen.
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'off');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'on');
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'off');
});
