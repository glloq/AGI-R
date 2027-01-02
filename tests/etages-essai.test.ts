// ETAGES-ESSAI-1 (greg 2027-01-01) : ce que la construction et le jeu d'un niveau de quatre étages ont montré.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, rebuiltByPlan, singleRoomPlan, withRoomRaise } from '../src/content/floor-plan';
import { stairsShape, storeyElevation } from '../src/content/floor-plan-storeys';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { movePile, resizePile } from '../src/content/room-pile';
import { accepted, setRoomCeiling, setStoreyHeight } from '../src/content/room-levels';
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

/** The openings of the first storey, « Marches jusqu’à l’ouverture » ticked. */
const stepped = (plan: FloorPlan) => plan.doors.map(item => (item.storey === 1 ? { ...item, climb: true } : item));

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

  it.each([0.15, 0.3, 0.5, 1])('sol surélevé de %s m : R-01 passe de l’ascenseur à la pièce et retour', raise => {
    const base = tower();
    const room = base.rooms.find(item => item.id === 'salle-1')!;
    const plan = changed(base, accepted(base, { ...base, rooms: base.rooms.map(item => (item === room ? withRoomRaise(base, item, raise) : item)), doors: stepped(base) }, {}));
    expect(checkFloorPlan(plan)).toEqual([]);
    const level = built(plan);
    const floor = storeyElevation(plan, 1);
    const door = plan.doors.find(item => item.storey === 1)!;
    const lift = plan.lifts![0]!;
    const inward = Math.sign(room.z + room.depth / 2 - door.z);
    const button = level.entities.find(item => item.id.endsWith('-appel-1'))!;
    expect(button.position[1]).toBeCloseTo(floor + raise + 0.45, 2);
    for (const mode of ['compact', 'tall', 'humanoid'] as const) {
      const world = new World(roomSchema.parse({ ...level, settings: { ...level.settings, robotModes: { allowed: [mode], start: mode } } }));
      const deck = level.entities.find(item => item.mechanism?.type === 'elevator')!;
      world.player.splice(0, 3, lift.x, 0, lift.z);
      expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 1 })).toBe(true);
      for (let i = 0; i < 600 && !world.liftPanel?.floors[1]?.here; i++) world.drive(0, 0, 1 / 30);
      for (let i = 0; i < 30; i++) world.drive(0, 0, 1 / 30);
      const go = (z: number) => { for (let i = 0; i < 400 && Math.abs(world.player[2] - z) > 0.05; i++) world.step(Math.sign(door.x - world.player[0]) * Math.min(1, Math.abs(door.x - world.player[0]) * 4), Math.sign(z - world.player[2]), 1 / 30); };
      go(door.z + inward * 4);
      expect(world.player[1]).toBeCloseTo(floor + raise, 1);
      go(door.z + inward * 0.25);
      expect(world.player[1]).toBeCloseTo(floor, 1);
    }
  });

  it('sol monté de 1 m sans marches demandées : accepté, rien dans la gaine de l’ascenseur', () => {
    const low = tower();
    const base = changed(low, setRoomCeiling(low, 'salle-1', 4));
    const plan = changed(base, accepted(base, { ...base, rooms: base.rooms.map(item => (item.id === 'salle-1' ? withRoomRaise(base, item, 1) : item)) }, {}));
    expect(plan.doors.find(item => item.storey === 1)!.climb).not.toBe(true);
    expect(built(plan).entities.some(item => item.id.includes('plan-step-'))).toBe(false);
  });

  it('sol surélevé de 50 cm : R-01 monte par une cage d’escalier, entre dans la pièce et repart ; sans marches, le sol reste plein', () => {
    const base = tower();
    const ground = base.rooms.find(item => item.id === 'salle-0')!;
    const spec = { kind: 'landing', climber: 'robot', from: 0, to: 1 } as const;
    const spot = coreSpot(base, spec, [ground.x + 0.5, ground.z + 4]);
    const made = addCore(base, { ...spec, rect: spot.rect, direction: spot.direction, link: 'passage' });
    if ('reason' in made) throw new Error(made.reason);
    const before = changed(base, made);
    const core = before.stairs[0]!.core!;
    const plan = changed(before, accepted(before, { ...before, rooms: before.rooms.map(item => (item.id === 'salle-1' ? withRoomRaise(before, item, 0.5) : item)), doors: stepped(before) }, {}));
    const shaft = plan.rooms.find(item => item.core === core)!;
    const door = plan.doors.find(item => item.storey === 1 && Math.abs(item.x - ground.x) < 0.01)!;
    const level = built(plan);
    const floor = storeyElevation(plan, 1);
    expect(shaft.x).toBeLessThan(ground.x);
    const world = new World(level);
    world.player.splice(0, 3, door.x - 0.45, floor + 0.01, door.z);
    const go = (x: number) => { for (let i = 0; i < 400 && Math.abs(world.player[0] - x) > 0.05; i++) world.step(Math.sign(x - world.player[0]), 0, 1 / 30); };
    go(door.x + 3);
    expect(world.player[1]).toBeCloseTo(floor + 0.5, 1);
    go(door.x - 0.45);
    expect(world.player[1]).toBeCloseTo(floor, 1);
    // Nothing by default (PIECES-24): raised without asking, the floor stays whole.
    const bare = changed(before, accepted(before, { ...before, rooms: before.rooms.map(item => (item.id === 'salle-1' ? withRoomRaise(before, item, 0.3) : item)) }, {}));
    expect(built(bare).entities.some(item => item.id.includes('plan-step-'))).toBe(false);
  });
});
