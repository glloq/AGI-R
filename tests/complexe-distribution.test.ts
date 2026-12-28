import { expect, test } from 'vitest';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { roomSchema } from '../src/content/room-migrations';
import { aiCastIds, castOf } from '../src/content/ai-cast';
import { screenColours, ziaColours } from '../src/content/zia-screens';

test('Complexe IA-1 : les cinq IA de la distribution ont chacune un écran à l’étage de ZIA', () => {
  const room = roomSchema.parse(complexeValidesRoom());
  const shown = room.entities.filter(entity => entity.zia).map(entity => castOf(entity.zia));
  for (const id of aiCastIds) expect(shown).toContain(id);
  const chef = room.entities.find(entity => entity.id === 'ia-ecran-chef')!;
  const desk = room.entities.find(entity => entity.id === 'zia-bureau')!;
  // On the desk, not in it nor beside it.
  expect(chef.position[1] - chef.size[1] / 2).toBeCloseTo(desk.position[1] + desk.size[1] / 2, 1);
  expect(Math.abs(chef.position[0] - desk.position[0]) + chef.size[0] / 2).toBeLessThanOrEqual(desk.size[0] / 2);
  expect(room.entities.length).toBeLessThanOrEqual(250);
});

test('IA-1 : un écran sans « who » reste celui de ZIA, dans sa teinte ; un autre prend ses propres couleurs', () => {
  expect(castOf(undefined)).toBe('zia');
  expect(screenColours({ tint: 'amber' })).toEqual(ziaColours.amber);
  expect(screenColours({ tint: 'amber', who: 'roux' })).not.toEqual(ziaColours.amber);
  expect(screenColours({ tint: 'blue', who: 'zia' })).toEqual(ziaColours.blue);
});

test('Complexe IA-3 : Rouge écrit avec son humeur à elle, ZIA garde la sienne et son affection', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  for (let t = 0; t < 30 * 24; t++) world.step(0, 0, 1 / 30);
  settle(world);
  const chef = world.zia.state.posts.find(post => post.who === 'noir');
  expect(chef?.text).toContain('Ici Rouge');
  expect(world.zia.moodOf('noir')).toBe('proud');
  expect(world.zia.moodOf('roux')).toBe('neutral');
  expect(world.zia.state.posts.some(post => !post.who)).toBe(true);
});

test('Complexe IA-4 : l’écran vert de ZIA montre ses yeux numériques', () => {
  const room = complexeValidesRoom();
  expect(room.entities.find(entity => entity.id === 'zia-ecran-vert')?.zia?.eyes).toBe('digital');
});
