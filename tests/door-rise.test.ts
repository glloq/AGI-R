// docs/219: a door that rises never stands in the way of the storey above; one that sinks leaves the way free.
import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { floorPlanRoom } from '../src/content/floor-plan';
import { floorPlanSchema } from '../src/content/room';
import { World } from '../src/runtime/world';

const finish = { material: 'concrete' };
const surface = { floor: finish, ceiling: finish, walls: finish };
type Doors = { id: string; storey?: number; x?: number; z?: number; kind?: string; motion?: string }[];
/** A west and an east room, each on two storeys unless `rooms` says otherwise, and doors in the wall between them. */
const build = (doors: Doors, upstairs: object[] = [{ id: 'c', label: 'C', x: 0, width: 4 }, { id: 'd', label: 'D', x: 4, width: 4 }]) => floorPlanRoom(floorPlanSchema.parse({
  version: 1, height: 2.6, wall: 0.15, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage 1' }],
  rooms: [{ id: 'a', label: 'A', x: 0, z: 0, width: 4, depth: 4, ...surface }, { id: 'b', label: 'B', x: 4, z: 0, width: 4, depth: 4, ...surface },
    ...upstairs.map(room => ({ storey: 1, z: 0, depth: 4, ...surface, ...room }))],
  doors: doors.map(door => ({ x: 4, z: 2, kind: 'door', width: 0.9, height: 2.1, auto: false, ...door })), ducts: [],
}), 'essai', 'Essai');
const travel = (room: ReturnType<typeof build>, id = 'porte') => {
  const door = room.entities.find(item => item.id === `plan-door-${id}`)!.mechanism;
  return door?.type === 'door' ? door.travel : undefined;
};

describe('une porte qui monte, sous un étage', () => {
  it('monte derrière un mur, ou loin de toute ouverture', () => {
    expect(travel(build([{ id: 'porte' }]))![1]).toBeCloseTo(1.995);
    expect(travel(build([{ id: 'porte', z: 1 }, { id: 'haut', storey: 1, z: 3, kind: 'passage' }]))![1]).toBeCloseTo(1.995);
  });

  it('descend dans le sol sous un passage, ou sous une grande pièce sans mur à cet endroit', () => {
    expect(travel(build([{ id: 'porte' }, { id: 'haut', storey: 1, kind: 'passage' }]))).toEqual([0, -2.11, 0]);
    expect(travel(build([{ id: 'porte' }], [{ id: 'c', label: 'C', x: 0, width: 8 }]))).toEqual([0, -2.11, 0]);
    expect(travel(build([{ id: 'porte' }], [{ id: 'c', label: 'C', x: 6, width: 2 }]))![1]).toBeCloseTo(1.995);
  });

  it('ouverte, elle laisse passer R-01 en bas comme en haut', () => {
    const room = build([{ id: 'porte' }, { id: 'haut', storey: 1, kind: 'passage' }]);
    for (const y of [0, room.entities.find(item => item.id === 'plan-floor-c')!.position[1] + 0.075]) {
      const world = new World({ ...room, spawn: [3, y, 2], links: [], reactions: [{ id: 'ouvrir', label: 'Ouvrir', when: [{ on: 'level-starts' }], do: [{ do: 'set', entity: 'plan-door-porte', input: 'in', value: true }], rerun: 'ignore' }] } as typeof room);
      for (let i = 0; i < 90; i++) world.step(0, 0, 1 / 30);
      world.heading = -Math.PI / 2;
      for (let i = 0; i < 150 && world.player[0] < 5.5; i++) world.drive(1, 0, 1 / 30);
      expect(world.player[0], `à ${y} m`).toBeGreaterThan(5.4);
      expect(world.player[1]).toBeCloseTo(y, 1);
    }
  });
});
