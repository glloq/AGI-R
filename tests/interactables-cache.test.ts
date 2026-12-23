import { expect, test } from 'vitest';
import { trajectory } from '../src/core/benchmark-scenarios';
import { campaignRooms } from '../src/content/campaign';
import { simulateTick } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { loadLabScenes } from './lab-scenes';

const ids = (list: readonly { id: string }[]) => list.map(entity => entity.id).join();
/** The search behind `interactables()`, without its cache. */
const fresh = (world: World) => ids((world as unknown as { findInteractables(): { id: string }[] }).findInteractables());

test('cibles d’interaction : la réponse gardée est celle d’une recherche fraîche, dans chaque salle, en roulant et en actionnant', async () => {
  const rooms = [...(await loadLabScenes()).map(scene => scene.room), ...campaignRooms];
  let acted = 0;
  for (const [index, room] of rooms.entries()) {
    const world = new World(room);
    const pilot = trajectory(2000 + index);
    for (let tick = 0; tick < 240; tick++) {
      // Every second of play, E on whatever is offered: doors open, items leave the floor.
      const target = tick % 30 === 29 ? world.nearestInteractable() : undefined;
      if (target) acted++;
      simulateTick(world, { drive: pilot.at(tick), actions: target ? [{ type: 'interact', entity: target.id }] : [] });
      // Asked twice, as a session does between two ticks: the second answer comes from the cache.
      world.interactables();
      expect(ids(world.interactables()), `${world.room.id}, tick ${tick}`).toBe(fresh(world));
    }
  }
  // The walk really pressed things, or the test would only cover a robot driving around.
  expect(acted).toBeGreaterThan(50);
// Every room of the Lab, the largest included: more than the usual 5 s on a busy machine.
}, 20_000);

test('cibles d’interaction : un robot posé ailleurs sans tick (voyage entre salles) n’hérite pas des cibles d’avant', async () => {
  const scenes = await loadLabScenes();
  const world = new World(scenes.find(scene => scene.key === 'bureaux')!.room);
  world.interactables();
  for (const entity of world.room.entities) {
    world.player[0] = entity.position[0];
    world.player[2] = entity.position[2] + 0.5;
    expect(ids(world.interactables()), entity.id).toBe(fresh(world));
  }
});
