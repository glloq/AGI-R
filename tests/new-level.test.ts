// OPTIM-8 (docs/153) : un nouveau niveau part sans aucune capacité, et « À vérifier » rend celles qu’un objet attend.
import { expect, test } from 'vitest';
import { withCapability } from '../src/apps/robot-settings';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { levelIssues } from '../src/content/level-checks';
import { capabilitySource, offeredCapabilityIds } from '../src/content/level-settings';
import { videRoom } from '../src/content/maps/une-piece';
import { asNewLevel } from '../src/content/new-level';
import { currentRoomSchema, type Entity, type Room } from '../src/content/room';
import { familiesOf } from '../src/runtime/families';

const base = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
const made = asNewLevel(base);
const add = (room: Room, mechanism: unknown): Room => currentRoomSchema.parse({
  ...room, entities: [...room.entities, { id: 'objet', label: 'Objet', position: [0, 1, 0], size: [0.3, 0.3, 0.3], color: '#ffffff', solid: false, mechanism } as Entity],
}) as Room;

test('un nouveau niveau, « Pièce vide » comprise, ne fait pas venir le lot photo ; un niveau qui ne dit rien le garde', () => {
  expect(offeredCapabilityIds.filter(id => capabilitySource(id, made.settings?.capabilities) !== 'off')).toEqual([]);
  expect(currentRoomSchema.parse(made)).toBeTruthy();
  for (const room of [made, videRoom()]) expect(familiesOf(room)).not.toContain('photo');
  expect(base.settings?.capabilities).toBeUndefined();
  expect(familiesOf(base)).toContain('photo');
});

test('un choix déjà écrit dans le niveau est gardé', () => {
  expect(asNewLevel(withCapability(base, 'camera')).settings?.capabilities).toMatchObject({ camera: 'start', projector: 'off', jump: 'off' });
});

test('ce qu’un objet attend : « À vérifier » propose de le donner, puis se tait', () => {
  const cases = [
    ['projector', { type: 'light-sensor', projector: true }],
    ['lamp', { type: 'light-sensor' }],
    ['lamp', { type: 'decal', facing: '+z', content: 'text', text: 'X', reveal: 'robot-lamp' }],
  ] as const;
  for (const [capability, mechanism] of cases) {
    const room = add(made, mechanism);
    expect(levelIssues(room).filter(issue => issue.fix)).toEqual([expect.objectContaining({ entity: 'objet', fix: capability })]);
    expect(levelIssues(withCapability(room, capability)).filter(issue => issue.fix)).toEqual([]);
  }
  expect(levelIssues(made).filter(issue => issue.fix)).toEqual([]);
});

test('une disquette qui accorde une capacité désactivée est signalée', () => {
  const room = add(made, { type: 'item', disk: { kind: 'capability', label: 'Photo', grants: 'camera' } });
  expect(levelIssues(room).map(issue => issue.text).join()).toContain('accorde « Appareil photo », capacité désactivée dans ce niveau');
});
