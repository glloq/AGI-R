import { describe, expect, it } from 'vitest';
import { pushLabRoom } from './fixtures/scenes/push-lab';
import { World } from '../src/runtime/world';

const TICK = 1 / 30;
const at = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);

describe('scène « poussee » (ADR 0086)', () => {
  it('se joue en roulant puis au pas de E : grande plaque, plaque étroite, caisse et sa boîte contre la butée', () => {
    const world = new World(pushLabRoom());
    // Middle: driving north (heading 0) pushes the crate onto the large plate.
    for (let tick = 0; tick < 30 * 6 && !world.active('plaque'); tick++) world.drive(1, 0, TICK);
    expect(world.active('plaque')).toBe(true);
    expect(world.active('voyant')).toBe(true);
    // East: a short drive brings the crate close; presses of E (2 cm) finish on the narrow plate.
    world.player.splice(0, 3, 2, 0, 1.5);
    world.heading = 0;
    world.stopDrive();
    for (let tick = 0; tick < 30 * 4 && at(world, 'caisse-fine')[2] > -0.6; tick++) world.drive(1, 0, TICK);
    for (let tick = 0; tick < 30; tick++) world.drive(0, 0, TICK);
    let presses = 0;
    while (!world.active('plaque-fine') && presses < 40) {
      world.player[2] = at(world, 'caisse-fine')[2] + 0.45;
      expect(world.interact('caisse-fine')).toBe(true);
      presses++;
    }
    expect(world.active('plaque-fine')).toBe(true);
    expect(Math.abs(at(world, 'caisse-fine')[2] + 0.9)).toBeLessThanOrEqual(0.07);
    // West: the crate and its box go together up to the stop, then both stay.
    world.player.splice(0, 3, -2, 0, 1.3);
    world.heading = 0;
    world.stopDrive();
    for (let tick = 0; tick < 30 * 8; tick++) world.drive(1, 0, TICK);
    const [, , crateZ] = at(world, 'caisse-portee');
    expect(at(world, 'boite')[2]).toBeCloseTo(crateZ, 9);
    // Against the stop (its south face at z −1.75): the crate's far face is there.
    expect(crateZ - 0.2).toBeCloseTo(-1.75, 3);
    expect(world.objectiveProgress?.complete ?? true).toBe(true);
  });
});
