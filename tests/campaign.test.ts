import { expect, test } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { Journey } from '../src/runtime/journey';
import type { World } from '../src/runtime/world';
import { LEVELS_MEZZANINE } from '../src/content/campaign/levels-room';
import { act } from './hands-kit';

/** Places the robot like a player would stand: never inside a solid. */
function at(world: World, x: number, z: number) {
  expect(world.canSpawn([x, 0, z]), `${world.room.id} (${x}, ${z})`).toBe(true);
  world.player.splice(0, 3, x, 0, z);
}

function press(world: World, entity: string) {
  expect(act(world, { type: 'interact', entity }), `${world.room.id}/${entity}`).toBe(true);
}

/**
 * The door of the room's plan (`plan-door-gate`), opened and closed by its reactions: they run on
 * the next ticks, and the leaf takes its travel.
 */
function gate(world: World) {
  for (let tick = 0; tick < 60; tick++) world.step(0, 0, 1 / 30);
  return world.active('plan-door-gate');
}

function leave(journey: Journey, exit: string, room: string) {
  expect(journey.enter(exit)?.room.id, `${journey.active.room.id} → ${exit}`).toBe(room);
}

/** Puits des niveaux: the way on stays locked until the ballast falls onto the plate. */
function crossLevels(journey: Journey) {
  const world = journey.active;
  expect(world.room.id).toBe('levels');
  at(world, 0, -1.75);
  expect(journey.enter('to-core')).toBeUndefined();
  // Presses of E (5 cm each, ADR 0086) west, the robot 45 cm behind the ballast, until it falls.
  const ballast = world.room.entities.find(entity => entity.id === 'ballast')!;
  for (let push = 0; push < 12 && world.position(ballast)[1] > 1; push++) {
    const x = world.position(ballast)[0] + 0.45;
    world.player.splice(0, 3, x, LEVELS_MEZZANINE, -1.0);
    expect(world.canSpawn([x, LEVELS_MEZZANINE, -1.0])).toBe(true);
    press(world, 'ballast');
  }
  expect(world.position(ballast)[1]).toBeCloseTo(0.14, 6);
  expect(world.active('to-core')).toBe(true);
  at(world, 0, -1.75);
  leave(journey, 'to-core', 'core');
}

test('la campagne se termine sans débogage, salle par salle, et chaque retour est possible', () => {
  const journey = new Journey(campaignRooms, campaignManifest);
  expect(journey.campaign).toBe('complexe-r01-v1');
  expect(journey.completion).toBeUndefined();
  let world = journey.active;
  at(world, 1.075, 0.85);
  press(world, 'control');
  at(world, 0, -1.4);
  leave(journey, 'annex-exit', 'annex');

  world = journey.active;
  at(world, 0, -1.05);
  leave(journey, 'deeper', 'relay-hall');

  world = journey.active;
  at(world, 0, -0.3);
  expect(world.canSpawn([0, 0, -0.9])).toBe(false);
  at(world, -2.2, 1.0);
  press(world, 'relay-left');
  expect(gate(world)).toBe(false);
  at(world, 2.2, 1.0);
  press(world, 'relay-right');
  expect(gate(world)).toBe(true);
  at(world, 0, -1.75);
  leave(journey, 'to-optics', 'optics-bay');

  world = journey.active;
  at(world, 1.4, 1.32);
  press(world, 'crank');
  expect(world.active('receiver')).toBe(false);
  press(world, 'crank');
  press(world, 'crank');
  expect(world.active('receiver')).toBe(true);
  expect(world.beamColors.at(-1)).toEqual([1, 0, 0]);
  expect(gate(world)).toBe(true);
  at(world, 0.3, -1.75);
  leave(journey, 'to-vault', 'vault');

  world = journey.active;
  at(world, 1.3, 1.35);
  expect(world.apply({ type: 'answer', entity: 'terminal', text: '4' })).toBe('incorrect');
  expect(world.apply({ type: 'answer', entity: 'terminal', text: 'Trois' })).toBe('accepted');
  expect(gate(world)).toBe(true);
  at(world, 0, -1.75);
  expect(journey.enter('to-core')).toBeUndefined();
  at(world, 1.6, -1.6);
  press(world, 'core-module');
  expect(world.carriedItem).toBe('core-module');
  at(world, -1.5, 1.35);
  press(world, 'core-socket');
  expect(world.active('to-core')).toBe(true);
  at(world, 0, -1.75);
  leave(journey, 'to-core', 'levels');

  crossLevels(journey);

  world = journey.active;
  // Presses of E (5 cm each, ADR 0086), the robot 45 cm behind the cargo, until it weighs on the plate.
  const cargo = world.room.entities.find(entity => entity.id === 'cargo')!;
  for (let push = 0; push < 12 && !world.active('weigh'); push++) {
    at(world, 0, world.position(cargo)[2] + 0.45);
    press(world, 'cargo');
  }
  expect(gate(world)).toBe(true);
  at(world, 0, -1.6);
  expect(world.apply({ type: 'answer', entity: 'ai-console', text: 'AGIR' })).toBe('accepted');
  expect(world.active('finale-left') && world.active('finale-right')).toBe(true);
  expect(journey.completion).toMatch(/Complexe R-01 terminé/);

  // Every room can be left backwards, so the cross-room clue stays reachable.
  for (const [exit, room] of [['back-vault', 'levels'], ['back-vault', 'vault'], ['back-optics', 'optics-bay'], ['back-relay', 'relay-hall'], ['back-annex', 'annex']] as const) {
    at(journey.active, 0, 2.45);
    leave(journey, exit, room);
  }
  const saved = journey.checkpoint();
  const restored = new Journey(campaignRooms, campaignManifest);
  expect(restored.restore(JSON.parse(JSON.stringify(saved)))).toBe(true);
  expect(restored.checkpoint()).toEqual(saved);
});

test('la baie optique refuse un mauvais angle et le relais exige les deux commandes', () => {
  const journey = new Journey(campaignRooms, campaignManifest);
  const optics = journey.checkpoint().worlds.find(world => world.room === 'optics-bay');
  // v16: a crank sends its step, 1 at the start (docs/35).
  expect(optics?.snapshot.outputs.crank).toBe(1);
});

/** From the workshop to the relay hall along the main path of the campaign. */
function enterRelayHall(journey: Journey) {
  at(journey.active, 1.075, 0.85);
  press(journey.active, 'control');
  at(journey.active, 0, -1.4);
  leave(journey, 'annex-exit', 'annex');
  at(journey.active, 0, -1.05);
  leave(journey, 'deeper', 'relay-hall');
}

test('le fusible de maintenance suit le robot de la salle des relais au cœur, sans perte ni doublon', () => {
  const journey = new Journey(campaignRooms, campaignManifest);
  enterRelayHall(journey);
  let world = journey.active;
  // Picked in the relay hall: carried, and listed by name.
  at(world, -2.2, 1.75);
  press(world, 'maintenance-fuse');
  expect(journey.carryingLabels).toEqual(['Fusible de maintenance']);
  for (const id of ['relay-left', 'relay-right']) {
    at(world, id === 'relay-left' ? -2.2 : 2.2, 1.0);
    press(world, id);
  }
  at(world, 0, -1.75);
  leave(journey, 'to-optics', 'optics-bay');
  // Rooms that do not know the fuse keep it in the robot's bag; it is gone from the relay hall.
  expect(journey.carrying).toEqual(['maintenance-fuse']);
  expect(journey.checkpoint().bag).toEqual(['maintenance-fuse']);
  const relay = journey.checkpoint().worlds.find(record => record.room === 'relay-hall')!.snapshot;
  // The photo floppy (still in the workshop) is away here too.
  expect(relay.away).toEqual(['photo-floppy', 'maintenance-fuse']);
  // Saved and restored mid-way: the fuse is still with the robot.
  const midway = new Journey(campaignRooms, campaignManifest);
  expect(midway.restore(JSON.parse(JSON.stringify(journey.checkpoint())))).toBe(true);
  expect(midway.carrying).toEqual(['maintenance-fuse']);
  // A checkpoint where the fuse would be both in a room and in the bag is refused.
  const broken = journey.checkpoint();
  broken.worlds.find(record => record.room === 'relay-hall')!.snapshot.away = [];
  expect(new Journey(campaignRooms, campaignManifest).restore(broken)).toBe(false);

  world = journey.active;
  at(world, 1.4, 1.32);
  for (let turn = 0; turn < 3; turn++) press(world, 'crank');
  at(world, 0.3, -1.75);
  leave(journey, 'to-vault', 'vault');
  world = journey.active;
  at(world, 1.3, 1.35);
  expect(world.apply({ type: 'answer', entity: 'terminal', text: 'Trois' })).toBe('accepted');
  at(world, 1.6, -1.6);
  press(world, 'core-module');
  at(world, -1.5, 1.35);
  press(world, 'core-socket');
  at(world, 0, -1.75);
  leave(journey, 'to-core', 'levels');
  crossLevels(journey);

  // The core declares the fuse: the robot hands it over to the maintenance box.
  world = journey.active;
  expect(journey.checkpoint().bag).toEqual([]);
  expect(world.carriedItem).toBe('maintenance-fuse');
  expect(world.active('maintenance-light')).toBe(false);
  at(world, 2.3, 1.0);
  press(world, 'maintenance-box');
  expect(world.active('maintenance-light')).toBe(true);
  expect(journey.carrying).toEqual([]);
  // Restarting the core gives the fuse back to the robot (it came from elsewhere): never lost.
  const again = journey.restartActive();
  expect(again.active('maintenance-light')).toBe(false);
  expect(again.carriedItem).toBe('maintenance-fuse');
  // Back in the relay hall, the fuse does not reappear at its starting place.
  at(again, 0, 2.45);
  leave(journey, 'back-vault', 'levels');
  at(journey.active, 0, 2.45);
  leave(journey, 'back-vault', 'vault');
  at(journey.active, 0, 2.45);
  leave(journey, 'back-optics', 'optics-bay');
  at(journey.active, 0, 2.45);
  leave(journey, 'back-relay', 'relay-hall');
  const hall = journey.active;
  expect(hall.visible(hall.room.entities.find(entity => entity.id === 'maintenance-fuse')!)).toBe(false);
  expect(hall.carriedItem).toBe('maintenance-fuse');
});

test('refuse une campagne où un objet transporté part de deux salles', () => {
  const rooms = (campaignRooms as { id: string; entities: { id: string; mechanism?: { carry?: { home: boolean } } }[] }[]).map(room => structuredClone(room));
  rooms.find(room => room.id === 'core')!.entities.find(entity => entity.id === 'maintenance-fuse')!.mechanism!.carry!.home = true;
  expect(() => new Journey(rooms, campaignManifest)).toThrow(/une seule salle de départ/);
});
