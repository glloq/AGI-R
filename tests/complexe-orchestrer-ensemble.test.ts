import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { roomSchema } from '../src/content/room-migrations';
import { levelLogic, type LogicLine } from '../src/content/level-logic';
import { planRoomGroups } from '../src/content/room-groups';
import { logicOverview } from '../src/content/logic-overview';

test('Complexe ORCH-G6 : la vue d’ensemble relie la salle rouge à l’étage de ZIA par le message de la salle rouge', async () => {
  const room = roomSchema.parse(complexeRoom());
  const owners = new Map<string, string>();
  for (const group of planRoomGroups(room)!.groups) for (const id of group.members) owners.set(id, group.id);
  const places = (line: LogicLine) => new Set([...line.objects.keys()].flatMap(id => owners.get(id) ?? []));
  const overview = logicOverview(room.floorPlan, levelLogic(room).sections.flatMap(section => section.lines), places);
  expect(overview.storeys).toEqual([0, 1]);
  expect(overview.rooms.find(item => item.id === 'accueil')!.chains).toBeGreaterThan(0);
  expect(overview.arrows).toContainEqual({ from: 'rouge', to: 'zia', via: ['✉ rouge-visitee'] });
  // En jeu : R-01 dans la salle rouge, l’étage de ZIA l’entend (la réaction a joué).
  const { World } = await import('../src/runtime/world');
  const { direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  settle(world, 2);
  expect(world.reactions!.snapshot().done).not.toContain('ensemble-zia-ecoute');
  expect(world.force('rouge-presence', true)).toBe(true);
  settle(world, 5);
  // « Une seule fois » : la réaction jouée est notée comme faite.
  expect(world.reactions!.snapshot().done).toContain('ensemble-zia-ecoute');
});
