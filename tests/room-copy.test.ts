import { describe, expect, it } from 'vitest';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { checkFloorPlan } from '../src/content/floor-plan';
import { copyRoom, nextLabel } from '../src/content/room-copy';

const room = (id: string, label: string, x: number, z: number, more: object = {}) => ({ id, label, x, z, width: 4, depth: 3, floor: { material: 'concrete' }, walls: { material: 'plaster' }, ceiling: { material: 'plaster' }, ...more });
const plan = (rooms: object[], more: object = {}): FloorPlan => floorPlanSchema.parse({ version: 1, rooms, doors: [], ...more });
const copy = (own: FloorPlan, id: string, alone?: boolean) => {
  const made = copyRoom(own, id, alone);
  if ('reason' in made) throw new Error(made.reason);
  return made;
};

describe('room copy (PIECES-28)', () => {
  it('sets the copy beside its model, with its pillars, walls and lamps, solid walls', () => {
    const own = plan([room('a', 'Bureau 1', 0, 0, { height: 3 })], {
      pillars: [{ id: 'pilier-1', x: 1, z: 1, size: 0.3 }], partitions: [{ id: 'mur-1', points: [[2, 0], [2, 1.5]], openings: [{ at: 0.7, width: 0.5, from: 0, to: 2 }] }],
      lamps: [{ id: 'lampe-1', x: 3, z: 2 }], doors: [{ id: 'porte-1', x: 0, z: 1.5, kind: 'door', width: 0.9, height: 2.1 }] });
    const { plan: made, id } = copy(own, 'a');
    expect(checkFloorPlan(made)).toEqual(checkFloorPlan(own));
    expect(made.rooms.find(item => item.id === id)).toMatchObject({ label: 'Bureau 2', x: 4, z: 0, width: 4, height: 3 });
    expect(made.pillars[1]).toMatchObject({ x: 5, z: 1 });
    expect(made.partitions[1]!.points).toEqual([[6, 0], [6, 1.5]]);
    expect(made.lamps[1]).toMatchObject({ x: 7, z: 2 });
    expect(made.doors).toHaveLength(1);
  });
  it('takes the first side free, and the whole pile unless one storey is asked for', () => {
    const own = plan([room('a', 'Hall', 0, 0), room('b', 'Quai', 4, 0), room('h', 'Hall (étage 1)', 0, 0, { storey: 1 })], { storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage 1' }] });
    const one = copy(own, 'a', true);
    expect(one.plan.rooms.find(item => item.id === one.id)).toMatchObject({ x: -4, z: 0, label: 'Hall 2' });
    expect(one.plan.rooms).toHaveLength(4);
    const both = copy(own, 'a').plan.rooms.slice(3);
    expect(both.map(item => [item.x, item.storey ?? 0, item.label])).toEqual([[-4, 0, 'Hall 2'], [-4, 1, 'Hall 2 (étage 1)']]);
  });
  it('numbers the names', () => {
    expect(nextLabel('Bureau 1', ['Bureau 1', 'Bureau 2'])).toBe('Bureau 3');
    expect(nextLabel('Hall', ['Hall'])).toBe('Hall 2');
    expect(nextLabel('Hall 2 (étage 1)', [])).toBe('Hall 3 (étage 1)');
    expect(nextLabel('x'.repeat(40), []).length).toBe(40);
  });
});
