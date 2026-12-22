// Lot ESC-1 (greg 2026-12-18) : une « Cage d'escalier » qui relie les étages choisis, en escalier ou en ascenseur, humain ou robot.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, singleRoomPlan } from '../src/content/floor-plan';
import { storeyCount } from '../src/content/floor-plan-storeys';
import { addCore, coreNeeds, planCores, removeCore, type CoreKind, type Climber } from '../src/content/stair-cores';
import type { FloorPlan } from '../src/content/room';

const base = (): FloorPlan => singleRoomPlan(6, 5, 2.6);
const room = base().rooms[0]!;
const beside = (width: number, depth: number) => ({ x: room.x + room.width, z: room.z, width, depth });

function made(kind: CoreKind, climber: Climber, to: number, rect = beside(10, 5)) {
  const result = addCore(base(), { kind, climber, from: 0, to, rect, link: 'passage' });
  if ('reason' in result) throw new Error(result.reason);
  return result;
}

describe('cages d’escalier sur plusieurs étages', () => {
  for (const kind of ['landing', 'around', 'straight', 'lift'] as const) {
    for (const climber of ['human', 'robot'] as const) {
      it(`${kind} ${climber} relie le rez au 3e étage`, () => {
        const need = coreNeeds(kind, climber);
        const rect = beside(Math.max(need.length, 4) + 0.5, Math.max(need.across, 4) + 0.5);
        const { plan, id } = made(kind, climber, 3, rect);
        expect(checkFloorPlan(plan)).toEqual([]);
        expect(storeyCount(plan)).toBe(4);
        const rooms = plan.rooms.filter(item => item.core === id);
        expect(rooms.map(item => item.storey ?? 0).sort()).toEqual([0, 1, 2, 3]);
        if (kind === 'lift') {
          expect(plan.lifts?.filter(item => item.core === id)).toHaveLength(1);
          expect(plan.lifts![0]!.width).toBe(climber === 'human' ? 2 : 1.8);
        } else expect(plan.stairs.filter(item => item.core === id)).toHaveLength(3);
        // The rooms on the ground floor are joined to the core.
        expect(plan.doors.some(door => (door.storey ?? 0) === 0)).toBe(true);
        expect(floorPlanEntities(plan).length).toBeGreaterThan(0);
        const [read] = planCores(plan);
        expect(read).toMatchObject({ id, kind, climber, from: 0, to: 3 });
      });
    }
  }

  it('refuse un seul étage, un rectangle trop petit ou sur une pièce', () => {
    expect(addCore(base(), { kind: 'landing', climber: 'robot', from: 1, to: 1, rect: beside(8, 5), link: 'passage' })).toHaveProperty('reason');
    expect(addCore(base(), { kind: 'around', climber: 'robot', from: 0, to: 2, rect: beside(2, 2), link: 'passage' })).toHaveProperty('reason');
    expect(addCore(base(), { kind: 'lift', climber: 'human', from: 0, to: 2, rect: { x: room.x + 1, z: room.z + 1, width: 3, depth: 3 }, link: 'passage' })).toHaveProperty('reason');
    expect(addCore(base(), { kind: 'lift', climber: 'human', from: 0, to: 9, rect: beside(3, 3), link: 'passage' })).toHaveProperty('reason');
  });

  it('se retire avec ses pièces, ses escaliers et ses ouvertures', () => {
    const { plan, id } = made('straight', 'human', 2);
    const gone = removeCore(plan, id);
    expect(gone.rooms.filter(item => item.core === id)).toEqual([]);
    expect(gone.stairs.filter(item => item.core === id)).toEqual([]);
    expect(gone.doors).toEqual(base().doors);
    expect(checkFloorPlan(gone)).toEqual([]);
    // The storeys added for it go with it.
    expect(storeyCount(gone)).toBe(1);
    expect(planCores(gone)).toEqual([]);
  });
});

describe('identifiants des cages', () => {
  it('donne cage-2 à la deuxième cage, quel que soit le nombre de ses pièces', () => {
    const first = made('lift', 'human', 2, beside(3, 3));
    const second = addCore(first.plan, { kind: 'lift', climber: 'robot', from: 0, to: 1, rect: { x: room.x + room.width, z: room.z + 3, width: 2.1, depth: 2.1 }, link: 'passage' });
    if ('reason' in second) throw new Error(second.reason);
    expect(second.id).toBe('cage-2');
  });
});

describe('cage posée d’un clic, tournée (ESC-2)', () => {
  it('prend la taille qu’il faut, se colle au mur voisin et monte dans le sens choisi', async () => {
    const { coreRectAt, nextDirection, overlapsRooms } = await import('../src/content/stair-cores');
    const plan = base();
    const need = coreNeeds('around', 'robot');
    // Pointer 0,4 m east of the room's east wall: slid against it, outside the room.
    const rect = coreRectAt(plan, [room.x + room.width + need.length / 2 + 0.4, room.z + 2.5], need, '+x');
    expect(rect.x).toBeCloseTo(room.x + room.width);
    expect(rect.width).toBeCloseTo(need.length);
    expect(overlapsRooms(plan, rect)).toBe(false);
    for (const direction of ['+x', '-x'] as const) {
      const made = addCore(plan, { kind: 'around', climber: 'robot', from: 0, to: 1, rect, link: 'passage', direction });
      if ('reason' in made) throw new Error(made.reason);
      expect(made.plan.stairs.find(item => item.core === made.id)!.direction).toBe(direction);
    }
    // Turned a quarter: along Z.
    expect(nextDirection('+x')).toBe('+z');
    expect(nextDirection('+x', -1)).toBe('-z');
    const turned = coreRectAt(plan, [room.x + room.width + 2, room.z + 2.5], need, '+z');
    expect(turned.depth).toBeCloseTo(need.length);
  });
});
