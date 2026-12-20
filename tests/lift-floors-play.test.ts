// Lot ESC-5 (greg 2026-12-19) : un ascenseur à étages posé d'un clic se joue de bout en bout :
// panneau d'étages dans la cabine, bouton d'appel à chaque palier.
import { expect, it } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { addCore } from '../src/content/stair-cores';
import { World } from '../src/runtime/world';

it('monte au 2e étage par le panneau, puis revient au 1er par son bouton de palier', () => {
  const base = singleRoomPlan(6, 5, 2.6);
  const room = base.rooms[0]!;
  const made = addCore(base, { kind: 'lift', climber: 'robot', from: 0, to: 2, rect: { x: room.x + room.width, z: room.z, width: 4.2, depth: 3 }, link: 'door' } as never);
  if ('reason' in made) throw new Error(made.reason);
  const level = floorPlanRoom(made.plan, 'ascenseur-test', 'Test');
  const world = new World(level);
  const deck = world.room.entities.find(entity => entity.id.startsWith('plan-lift-') && entity.mechanism?.type === 'elevator')!;
  const top = () => world.position(deck)[1] + deck.size[1] / 2;
  const tick = (count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };
  world.player.splice(0, 3, deck.position[0], top(), deck.position[2]);
  const panel = world.liftPanel!;
  expect(panel.floors.map(floor => floor.label)).toEqual(['Rez-de-chaussée', 'Étage 1', 'Étage 2']);
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 2 })).toBe(true);
  tick(30 * 30);
  expect(top()).toBeCloseTo(storeyElevation(made.plan, 2) + 0.06, 2);
  expect(world.player[1]).toBeCloseTo(top(), 2);
  expect(world.liftPanel!.floors[2]!.here).toBe(true);
  // Off the cabin, called back from the first floor's landing.
  const button = level.entities.find(entity => entity.id === `${deck.id}-appel-1`)!;
  world.player.splice(0, 3, button.position[0], button.position[1] - 0.45, button.position[2] + 0.4);
  expect(world.liftPanel).toBeUndefined();
  expect(world.apply({ type: 'interact', entity: button.id })).toBe(true);
  tick(30 * 30);
  expect(top()).toBeCloseTo(button.position[1] - 0.45 + 0.06, 2);
});
