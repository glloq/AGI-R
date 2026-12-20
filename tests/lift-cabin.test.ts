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
  expect(config?.landings?.every(ids => ids.length === 2)).toBe(true);
  // Three walls (the side of the doors stays open) and a roof, riding the platform.
  const cabin = room.entities.filter(entity => entity.parent === deck.id);
  expect(cabin).toHaveLength(4);
  expect(cabin.filter(entity => entity.solid)).toHaveLength(3);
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
  const [bottom, , top] = config!.landings!;
  const wall = world.room.entities.find(entity => entity.parent === deck.id && entity.solid)!;
  const surface = () => world.position(deck)[1] + deck.size[1] / 2;
  const tick = (count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };
  expect(bottom!.every(id => world.active(id))).toBe(true);
  expect(top!.some(id => world.active(id))).toBe(false);
  // R-01 drives in: the cabin no longer leaves by itself, it waits for its panel.
  world.player.splice(0, 3, deck.position[0], surface(), deck.position[2]);
  tick(30 * 5);
  expect(surface()).toBeCloseTo(deck.position[1] + deck.size[1] / 2, 3);
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 2 })).toBe(true);
  tick(15);
  // Doors shut at once, the cabin still waits for them to close.
  expect(bottom!.some(id => world.active(id))).toBe(false);
  expect(surface()).toBeCloseTo(deck.position[1] + deck.size[1] / 2, 3);
  const wallStart = world.position(wall)[1];
  tick(30 * 30);
  expect(surface()).toBeCloseTo(storeyElevation(plan, 2) + 0.06, 2);
  expect(world.player[1]).toBeCloseTo(surface(), 2);
  expect(world.position(wall)[1] - wallStart).toBeCloseTo(storeyElevation(plan, 2), 2);
  expect(top!.every(id => world.active(id))).toBe(true);
  expect(bottom!.some(id => world.active(id))).toBe(false);
});
