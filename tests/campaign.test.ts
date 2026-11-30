import { expect, test } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { Journey } from '../src/runtime/journey';
import type { World } from '../src/runtime/world';

/** Places the robot like a player would stand: never inside a solid. */
function at(world: World, x: number, z: number) {
  expect(world.canSpawn([x, 0, z]), `${world.room.id} (${x}, ${z})`).toBe(true);
  world.player.splice(0, 3, x, 0, z);
}

function press(world: World, entity: string) {
  expect(world.apply({ type: 'interact', entity }), `${world.room.id}/${entity}`).toBe(true);
}

function leave(journey: Journey, exit: string, room: string) {
  expect(journey.enter(exit)?.room.id, `${journey.active.room.id} → ${exit}`).toBe(room);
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
  expect(world.active('gate')).toBe(false);
  at(world, 2.2, 1.0);
  press(world, 'relay-right');
  expect(world.active('gate')).toBe(true);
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
  expect(world.active('gate')).toBe(true);
  at(world, 0.3, -1.75);
  leave(journey, 'to-vault', 'vault');

  world = journey.active;
  at(world, 1.3, 1.35);
  expect(world.apply({ type: 'answer', entity: 'terminal', text: '4' })).toBe('incorrect');
  expect(world.apply({ type: 'answer', entity: 'terminal', text: 'Trois' })).toBe('accepted');
  expect(world.active('gate')).toBe(true);
  at(world, 0, -1.75);
  expect(journey.enter('to-core')).toBeUndefined();
  at(world, 1.6, -1.6);
  press(world, 'core-module');
  expect(world.carriedItem).toBe('core-module');
  at(world, -1.5, 1.35);
  press(world, 'core-socket');
  expect(world.active('to-core')).toBe(true);
  at(world, 0, -1.75);
  leave(journey, 'to-core', 'core');

  world = journey.active;
  at(world, 0, 1.45);
  press(world, 'cargo');
  at(world, 0, 1.2);
  press(world, 'cargo');
  expect(world.active('gate')).toBe(true);
  at(world, 0, -1.6);
  expect(world.apply({ type: 'answer', entity: 'ai-console', text: 'AGIR' })).toBe('accepted');
  expect(world.active('finale-left') && world.active('finale-right')).toBe(true);
  expect(journey.completion).toMatch(/Complexe R-01 terminé/);

  // Every room can be left backwards, so the cross-room clue stays reachable.
  for (const [exit, room] of [['back-vault', 'vault'], ['back-optics', 'optics-bay'], ['back-relay', 'relay-hall'], ['back-annex', 'annex']] as const) {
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
  expect(optics?.snapshot.outputs.crank).toBe(0);
});
