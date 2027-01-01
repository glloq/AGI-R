// ETAGES-ESSAI-1 (greg 2027-01-01) : ce que la construction et le jeu d'un niveau de quatre étages ont montré.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, rebuiltByPlan, singleRoomPlan } from '../src/content/floor-plan';
import { stairsShape, storeyElevation } from '../src/content/floor-plan-storeys';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { movePile, resizePile } from '../src/content/room-pile';
import { setRoomCeiling, setStoreyHeight } from '../src/content/room-levels';
import { addCore, coreSpot } from '../src/content/stair-cores';
import { World } from '../src/runtime/world';

/** Four storeys of 10 × 8 m, 2.6 m high, a lift from the bottom to the top. */
function tower(): FloorPlan {
  const ground = singleRoomPlan(10, 8, 2.6);
  const room = ground.rooms[0]!;
  const plan = floorPlanSchema.parse({
    ...ground, storeys: [0, 1, 2, 3].map(index => ({ label: index ? `Étage ${index}` : 'Rez-de-chaussée' })),
    rooms: [0, 1, 2, 3].map(storey => ({ ...room, id: `salle-${storey}`, label: `Salle ${storey}`, ...(storey ? { storey } : {}) })),
  });
  const spec = { kind: 'lift', climber: 'robot', from: 0, to: 3 } as const;
  const spot = coreSpot(plan, spec, [room.x + 5, room.z - 1]);
  const made = addCore(plan, { ...spec, rect: spot.rect, direction: spot.direction, link: 'passage' });
  if ('reason' in made) throw new Error(made.reason);
  return made.plan;
}
const built = (plan: FloorPlan) => roomSchema.parse(floorPlanRoom(plan, 'tour', 'Tour'));
const changed = (plan: FloorPlan, made: { plan: FloorPlan } | { reason: string }) => {
  if ('reason' in made) throw new Error(made.reason);
  return rebuiltByPlan(built(plan), made.plan).floorPlan! as FloorPlan;
};

describe('un niveau de quatre étages', () => {
  it('un ascenseur jusqu’au 3e étage donne un niveau valide, même à plus de 10 m de haut', () => {
    let plan = tower();
    expect(new Set(built(plan).entities.map(item => item.id)).size).toBe(built(plan).entities.length);
    for (const storey of [0, 1, 2]) plan = changed(plan, setRoomCeiling(plan, `salle-${storey}`, 4));
    const room = built(plan);
    const deck = room.entities.find(item => item.mechanism?.type === 'elevator')!;
    expect(storeyElevation(plan, 3)).toBeGreaterThan(12);
    const world = new World(room);
    world.player.splice(0, 3, deck.position[0], 0, deck.position[2]);
    expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 3 })).toBe(true);
    for (let i = 0; i < 40 * 30; i++) world.drive(0, 0, 1 / 30);
    expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 3), 2);
  });

  it('un étage réglé 10 cm plus bas que ses pièces : l’escalier arrive sur un sol sans rebord', () => {
    const base = tower();
    const room = base.rooms[0]!;
    const withStairs = floorPlanSchema.parse({ ...base, stairs: [{ id: 'escalier-1', x: room.x + 2, z: room.z + 6.3, direction: '+x', width: 1, steps: 'robot' }] });
    const plan = changed(withStairs, setStoreyHeight(withStairs, 0, 2.5));
    expect(checkFloorPlan(plan)).toEqual([]);
    // What the author asked for the room is kept: back to automatic, it is 2.6 m high again.
    expect(plan.rooms[0]!.height ?? plan.height).toBe(2.6);
    const shape = stairsShape(plan, plan.stairs[0]!);
    const world = new World(built(plan));
    world.player.splice(0, 3, plan.stairs[0]!.x - 0.5, 0, plan.stairs[0]!.z);
    for (let i = 0; i < 900 && world.player[0] < shape.rect.x + shape.run + 0.5; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(shape.rect.x + shape.run + 0.45);
    expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 1), 2);
  });

  it('un mur rapproché pousse l’escalier dans la pièce, ou le dit quand il n’y tient plus', () => {
    const base = tower();
    const room = base.rooms[0]!;
    const plan = floorPlanSchema.parse({ ...base, stairs: [{ id: 'escalier-1', x: room.x + 2, z: room.z + 6.3, direction: '+x', width: 1, steps: 'robot' }] });
    const less = changed(plan, resizePile(plan, room.id, { depth: 6.5, width: 8 }));
    const { rect } = stairsShape(less, less.stairs[0]!);
    expect(rect.z + rect.depth).toBeLessThanOrEqual(room.z + 6.5);
    expect(room.x + 8 - rect.x - rect.width).toBeGreaterThanOrEqual(0.5);
    const made = resizePile(plan, room.id, { width: 5 });
    expect('reason' in made && made.reason).toContain('Escalier 1');
  });

  it('l’ascenseur et l’escalier vont avec la pièce déplacée, la gaine avec son mur', () => {
    const base = tower();
    const room = base.rooms[0]!;
    const plan = floorPlanSchema.parse({ ...base, stairs: [{ id: 'escalier-1', x: room.x + 2, z: room.z + 6.3, direction: '+x', width: 1, steps: 'robot' }] });
    const shaft = (whole: FloorPlan) => whole.rooms.filter(item => item.core).map(item => [item.x, item.z, item.width, item.depth]);
    const gone = (by: number) => shaft(plan).map(([x, z, width, depth]) => [x! + by, z! + by, width, depth]);
    const moved = changed(plan, movePile(plan, room.id, 1, 1));
    expect(shaft(moved)).toEqual(gone(1).map(item => item.map(value => expect.closeTo(value!, 3))));
    expect(moved.lifts![0]!.x).toBeCloseTo(plan.lifts![0]!.x + 1, 3);
    expect(moved.stairs[0]).toMatchObject({ x: plan.stairs[0]!.x + 1, z: plan.stairs[0]!.z + 1 });
    expect(moved.doors).toHaveLength(plan.doors.length);
    // The shaft stands behind the south or north wall: widening the room that way pushes it, its size kept.
    const south = shaft(plan)[0]![1]! > room.z;
    const deep = changed(plan, resizePile(plan, room.id, { depth: 9 }));
    expect(shaft(deep).map(item => [item[1], item[3]])).toEqual(shaft(plan).map(item => [expect.closeTo(item[1]! + (south ? 1 : 0), 3), item[3]]));
    expect(deep.doors).toHaveLength(plan.doors.length);
  });
});
