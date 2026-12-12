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
