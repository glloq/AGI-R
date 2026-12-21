// Lot ASC-1 (greg 2026-12-20) : l'ascenseur à étages est une cabine fermée derrière des portes
// d'ascenseur, avec un bouton d'appel et un voyant « présent » à chaque palier.
import { expect, it } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { addCore, coreNeeds } from '../src/content/stair-cores';
import { addStoreyOnTop } from '../src/content/rooms-in-view';
import { World } from '../src/runtime/world';

function level() {
  let base = singleRoomPlan(6, 5, 2.6);
  // A room on each storey, beside the shaft.
  for (let storey = 1; storey <= 2; storey++) {
    const added = addStoreyOnTop(base);
    if ('reason' in added) throw new Error(added.reason);
    base = added.plan;
  }
  const room = base.rooms[0]!;
  const need = coreNeeds('lift', 'robot');
  const made = addCore(base, { kind: 'lift', climber: 'robot', from: 0, to: 2, rect: { x: room.x + room.width, z: room.z + 1, width: need.length, depth: need.across }, link: 'passage' } as never);
  if ('reason' in made) throw new Error(made.reason);
  return { plan: made.plan, room: floorPlanRoom(made.plan, 'ascenseur-cabine', 'Test') };
}

it('pose des portes d’ascenseur, une cabine, un bouton et un voyant à chaque palier', () => {
  const { plan, room } = level();
  const doors = plan.doors.filter(door => door.look === 'elevator');
  expect(doors).toHaveLength(3);
  expect(doors.every(door => door.motion === 'slide2' && door.auto === false)).toBe(true);
  const deck = room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
  const config = deck.mechanism?.type === 'elevator' ? deck.mechanism : undefined;
  expect(config?.landings).toHaveLength(3);
  // A landing door, its lamp, and the cabin's own door (ASC-2) on every floor's list.
  expect(config?.landings?.every(ids => ids.length === 3)).toBe(true);
  // Three walls, the cabin's door on the side of the landing doors (ASC-2) and a roof, riding the platform.
  const cabin = room.entities.filter(entity => entity.parent === deck.id);
  expect(cabin).toHaveLength(5);
  expect(cabin.filter(entity => entity.solid)).toHaveLength(4);
  expect(cabin.filter(entity => entity.mechanism?.type === 'door')).toHaveLength(1);
  // ASC-2: no floor or ceiling left in the shaft between the bottom and the top.
  const shaft = plan.rooms.filter(item => item.core)[0]!;
  const inShaft = (entity: (typeof room.entities)[number]) => (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.mechanism &&
    Math.abs(entity.position[0] - (shaft.x + shaft.width / 2)) < shaft.width / 2 && Math.abs(entity.position[2] - (shaft.z + shaft.depth / 2)) < shaft.depth / 2;
  const slabs = room.entities.filter(inShaft).map(entity => entity.position[1]);
  expect(slabs.every(y => y < 0.05 || y > storeyElevation(plan, 2) + 0.5)).toBe(true);
  // The call buttons are outside the shaft, on the landing.
  for (const call of config?.calls ?? []) {
    const button = room.entities.find(entity => entity.id === call)!;
    expect(button.position[0]).toBeLessThan(deck.position[0] - deck.size[0] / 2);
  }
});

it('ouvre le palier où attend la cabine, ferme avant de partir et emporte ses parois', () => {
  const { plan, room } = level();
  const world = new World(room);
  const deck = world.room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
  const config = deck.mechanism?.type === 'elevator' ? deck.mechanism : undefined;
  const landing = (ids: readonly string[]) => ids.filter(id => !id.includes('-porte-'));
  const [bottom, , top] = config!.landings!.map(landing);
  const door = world.room.entities.find(entity => entity.parent === deck.id && entity.mechanism?.type === 'door')!;
  const wall = world.room.entities.find(entity => entity.parent === deck.id && entity.solid)!;
  const surface = () => world.position(deck)[1] + deck.size[1] / 2;
  const tick = (count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };
  expect(bottom!.every(id => world.active(id))).toBe(true);
  expect(top!.some(id => world.active(id))).toBe(false);
  expect(world.active(door.id)).toBe(true);
  // R-01 drives in: the cabin no longer leaves by itself, it waits for its panel.
  world.player.splice(0, 3, deck.position[0], surface(), deck.position[2]);
  tick(30 * 5);
  expect(surface()).toBeCloseTo(deck.position[1] + deck.size[1] / 2, 3);
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 2 })).toBe(true);
  tick(15);
  // Doors shut at once, the cabin still waits for them to close.
  expect(bottom!.some(id => world.active(id))).toBe(false);
  expect(world.active(door.id)).toBe(false);
  expect(surface()).toBeCloseTo(deck.position[1] + deck.size[1] / 2, 3);
  const wallStart = world.position(wall)[1];
  // ASC-2: R-01 turned to face the cabin's door while it travels.
  const facing = () => Math.atan2(-(world.position(door)[0] - deck.position[0]), -(world.position(door)[2] - deck.position[2]));
  tick(60);
  expect(Math.abs(Math.atan2(Math.sin(world.heading - facing()), Math.cos(world.heading - facing())))).toBeLessThan(0.05);
  expect(world.liftRide).toBeDefined();
  tick(30 * 30);
  expect(surface()).toBeCloseTo(storeyElevation(plan, 2) + 0.06, 2);
  expect(world.player[1]).toBeCloseTo(surface(), 2);
  expect(world.position(wall)[1] - wallStart).toBeCloseTo(storeyElevation(plan, 2), 2);
  expect(top!.every(id => world.active(id))).toBe(true);
  expect(bottom!.some(id => world.active(id))).toBe(false);
  expect(world.active(door.id)).toBe(true);
  expect(world.liftRide).toBeUndefined();
});
