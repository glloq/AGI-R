import { expect, it } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { LEVELS_MEZZANINE, levelsRoom } from '../src/content/campaign/levels-room';
import { closeRoom } from '../src/content/close-room';
import { Journey } from '../src/runtime/journey';
import { World } from '../src/runtime/world';

/** Drives toward (x, z) like a player holding the keys: turn, then forward, 30 ticks a second. */
function driveTo(world: World, x: number, z: number, seconds = 12) {
  for (let tick = 0; tick < seconds * 30; tick++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.08) return;
    world.step(Math.sign(dx) * Math.min(1, Math.abs(dx) * 4), Math.sign(dz) * Math.min(1, Math.abs(dz) * 4), 1 / 30);
  }
}

it('le puits des niveaux se résout en conduisant : escalier, mezzanine, lest poussé dans le vide, sortie', () => {
  const world = new World(closeRoom(levelsRoom()));
  const crate = world.room.entities.find(entity => entity.id === 'ballast')!;
  expect(world.canExit(world.room.entities.find(entity => entity.id === 'to-core')!)).toBe(false);
  // Along the south wall to the foot of the stairs, then up them to the mezzanine.
  driveTo(world, 1.9, 2.75);
  driveTo(world, 1.9, 0.2);
  expect(world.player[1]).toBeCloseTo(LEVELS_MEZZANINE, 6);
  // Behind the ballast, then two pushes west through the gap in the rail.
  driveTo(world, 1.95, -1.0);
  for (let push = 0; push < 2; push++) {
    const [bx, , bz] = world.position(crate);
    world.player.splice(0, 3, bx + 0.45, LEVELS_MEZZANINE, bz);
    expect(world.interact('ballast'), `poussée ${push + 1}`).toBe(true);
  }
  expect(world.position(crate)[1]).toBeCloseTo(0.14, 6);
  expect(world.active('ballast-plate')).toBe(true);
  expect(world.canExit(world.room.entities.find(entity => entity.id === 'to-core')!)).toBe(true);
  // The rails hold the robot on the deck elsewhere; it goes back down the stairs to the exit.
  driveTo(world, 1.9, 2.75);
  driveTo(world, 0, 2.2);
  expect(world.player[1]).toBeCloseTo(0, 6);
  driveTo(world, 0, -1.8);
  expect(world.nearestInteractable()?.id).toBe('to-core');
});

it('une sauvegarde faite avant l’ajout de la salle reprend, la nouvelle salle telle que conçue', () => {
  const journey = new Journey(campaignRooms, campaignManifest);
  const saved = journey.checkpoint();
  const older = { ...saved, worlds: saved.worlds.filter(record => record.room !== 'levels') };
  const restored = new Journey(campaignRooms, campaignManifest);
  expect(restored.restore(JSON.parse(JSON.stringify(older)))).toBe(true);
  expect(restored.checkpoint().worlds.map(record => record.room)).toContain('levels');
  // A save naming a room the campaign does not have is still refused.
  const unknown = { ...saved, worlds: [...saved.worlds, { ...saved.worlds[0]!, room: 'ghost' }] };
  expect(new Journey(campaignRooms, campaignManifest).restore(JSON.parse(JSON.stringify(unknown)))).toBe(false);
});
