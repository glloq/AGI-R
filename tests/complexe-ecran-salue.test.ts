import { expect, test } from 'vitest';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { roomSchema } from '../src/content/room-migrations';
import { greetIds, screenGreets, withScreenGreeting } from '../src/content/screen-greet';

test('ZIA-NOEUDS-8 : « Salue R-01 » pose une zone et une réaction visibles, et les retire', () => {
  const room = roomSchema.parse(complexeValidesRoom());
  const screen = room.entities.find(entity => entity.id === 'ia-ecran-chef')!;
  expect(screenGreets(room, screen)).toBe(false);
  const on = withScreenGreeting(room, screen.id, true)!;
  expect(roomSchema.safeParse(on).success).toBe(true);
  const ids = greetIds(screen);
  const zone = on.entities.find(entity => entity.id === ids.zone)!;
  expect(zone.mechanism?.type).toBe('zone');
  expect(zone.solid).toBe(false);
  const reaction = on.reactions!.find(item => item.id === ids.reaction)!;
  expect(reaction.group).toBe('ZIA');
  expect(reaction.when).toEqual([{ on: 'turns-on', entity: ids.zone }]);
  expect(reaction.do[0]).toMatchObject({ do: 'zia', say: 'hello', who: 'noir' });
  expect(screenGreets(on, screen)).toBe(true);
  // Twice on: still one of each; off: both gone.
  const again = withScreenGreeting(on, screen.id, true)!;
  expect(again.entities.filter(entity => entity.id === ids.zone)).toHaveLength(1);
  const off = withScreenGreeting(again, screen.id, false)!;
  expect(off.entities.some(entity => entity.id === ids.zone)).toBe(false);
  expect(screenGreets(off, screen)).toBe(false);
  // Not a screen of an AI: nothing.
  expect(withScreenGreeting(room, room.entities.find(entity => !entity.zia)!.id, true)).toBeUndefined();
});

test('Complexe ZIA-NOEUDS-8 : l’écran de Gris salue R-01 quand il s’approche', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const room = direct();
  expect(room.entities.length).toBeLessThanOrEqual(250);
  const screen = room.entities.find(entity => entity.id === 'ia-ecran-chat-gris')!;
  const zone = room.entities.find(entity => entity.id === greetIds(screen).zone)!;
  expect(zone).toBeDefined();
  const world = new World(room);
  settle(world, 1);
  const before = world.zia.state.posts.filter(post => post.who === 'gris').length;
  world.player[0] = zone.position[0];
  world.player[1] = zone.position[1] - zone.size[1] / 2 + 0.3;
  world.player[2] = zone.position[2];
  settle(world, 1);
  const greeted = world.zia.state.posts.filter(post => post.who === 'gris');
  expect(greeted.length).toBe(before + 1);
});
