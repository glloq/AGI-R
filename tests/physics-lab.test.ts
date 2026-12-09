import { describe, expect, it } from 'vitest';
import { labCatalog } from './fixtures/scenes/catalog';
import { labObjectives, withLabObjectives } from './fixtures/scenes/sandbox-objectives';
import { roomSchema } from '../src/content/room-migrations';
import { physicsLabRoom } from './fixtures/scenes/physics-lab';
import { probePhysics, physicsLines, physicsText } from '../src/runtime/physics-probe';
import { World } from '../src/runtime/world';

const TICK = 1 / 30;
const at = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
const drive = (world: World, seconds: number, throttle = 1, steering = 0) => {
  for (let tick = 0; tick < Math.round(seconds / TICK); tick++) world.drive(throttle, steering, TICK);
};
/** Puts the robot somewhere, facing `heading` (0: north), at a standstill. */
function place(world: World, x: number, y: number, z: number, heading = 0) {
  world.player.splice(0, 3, x, y, z);
  world.heading = heading;
  world.stopDrive();
}

describe('scène « physique » (ADR 0132) : qualification du déplacement', () => {
  it('est une scène du Lab avec ses objectifs, et tous ses blocs dynamiques s’endorment', () => {
    const entry = labCatalog.find(scene => scene.key === 'physique')!;
    expect(entry.roomId).toBe('physics-lab');
    expect(labObjectives('physique')).toBeDefined();
    const world = new World(physicsLabRoom());
    expect(world.blockStats.dynamic).toBe(37);
    // The block on the icy ramp goes down by itself, the one on the dry ramp stays; the parcel
    // rides the belt to its end and drops off it.
    const dry = at(world, 'bloc-rampe-seche');
    drive(world, 12, 0);
    expect(at(world, 'bloc-rampe-glace')[1]).toBeCloseTo(0.2, 6);
    expect(at(world, 'bloc-rampe-glace')[2]).toBeGreaterThan(-1.6);
    expect(at(world, 'bloc-rampe-seche')).toEqual(dry);
    expect(at(world, 'colis')[2]).toBeLessThan(-1);
    expect(at(world, 'colis')[1]).toBeCloseTo(0.15, 6);
    expect(world.blockStats.awake).toBe(0);
    // Everything asleep: a tick tests no block any more.
    const tests = world.blockStats.tests;
    drive(world, 1, 0);
    expect(world.blockStats.tests).toBe(tests);
  });

  it('se joue : le bloc léger sur sa plaque, l’interrupteur du pont par la rampe', () => {
    const world = new World(roomSchema.parse(withLabObjectives('physique', physicsLabRoom())));
    place(world, 1.4, 0, 4.2);
    for (let tick = 0; tick < 30 * 8 && !world.active('plaque-masse'); tick++) world.drive(1, 0, TICK);
    expect(world.active('plaque-masse')).toBe(true);
    drive(world, 0.5, 0);
    expect(world.active('voyant-masse')).toBe(true);
    place(world, -1, 0, -0.4);
    drive(world, 2.6);
    expect(world.player[1]).toBeCloseTo(0.3, 6);
    place(world, 0, 0.3, -3.9);
    expect(world.interact('interrupteur-pont')).toBe(true);
    drive(world, 0.2, 0);
    expect(world.active('voyant-pont')).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });

  it('les masses dépendent du mode : 55 kg en tank compact seulement, 30 kg pas en humanoïde', () => {
    const pushed = (mode: 'compact' | 'tall' | 'humanoid', block: string, x: number) => {
      const world = new World(physicsLabRoom());
      if (mode !== 'tall') expect(world.apply({ type: 'mode', mode })).toBe(true);
      place(world, x, 0, 4.2);
      const start = at(world, block)[2];
      drive(world, 1.5);
      return start - at(world, block)[2];
    };
    expect(pushed('compact', 'masse-55', 3.2)).toBeGreaterThan(0.05);
    expect(pushed('tall', 'masse-55', 3.2)).toBe(0);
    expect(pushed('tall', 'masse-30', 2.3)).toBeGreaterThan(0.05);
    expect(pushed('humanoid', 'masse-30', 2.3)).toBe(0);
    expect(pushed('humanoid', 'masse-8', 1.4)).toBeGreaterThan(0.05);
  });

  it('au bord du pont, la sonde voit les appuis perdus, puis R-01 bascule et tombe', () => {
    const world = new World(physicsLabRoom());
    // On the deck, facing east (heading −π/2), its centre 6 cm before the east edge.
    place(world, 1.44, 0.3, -2.8, -Math.PI / 2);
    drive(world, 0.1, 0);
    const steady = probePhysics(world);
    expect(steady.support?.id).toBe('pont');
    expect(steady.lost).toBe(2);
    expect(steady.state).toBe('rest');
    expect(steady.grip).toBeCloseTo(0.85, 6);
    expect(physicsLines(steady).positions.length).toBe(physicsLines(steady).colors.length);
    expect(physicsText(steady, entity => entity.label)).toContain('Support : Pont métallique');
    expect(physicsText(steady, entity => entity.label)).toContain('Appuis : 2/4');
    // Creeping on: the centre of gravity passes the edge, it teeters, tips and lands on the floor.
    let teetered = false;
    for (let tick = 0; tick < 30 * 4 && world.player[1] > 0; tick++) {
      world.drive(0.3, 0, TICK);
      if (probePhysics(world).state === 'teeter') teetered = true;
    }
    expect(teetered).toBe(true);
    expect(world.player[1]).toBe(0);
    expect(world.player[0]).toBeGreaterThan(1.7);
  });

  it('le bloc de 20 kg lâché glisse plus loin sur l’huile que sur le caoutchouc', () => {
    const glide = (block: string, z: number) => {
      const world = new World(physicsLabRoom());
      place(world, -4.8, 0.02, z + 0.45);
      const start = at(world, block)[2];
      drive(world, 0.8);
      const released = at(world, block)[2];
      drive(world, 3, 0);
      expect(world.blockStats.awake).toBe(0);
      return { pushed: start - released, glided: released - at(world, block)[2] };
    };
    const oil = glide('bloc-huile', 2.4);
    const rubber = glide('bloc-caoutchouc', 0.3);
    expect(oil.pushed).toBeGreaterThan(0.05);
    expect(rubber.pushed).toBeGreaterThan(0.05);
    expect(oil.glided).toBeGreaterThan(rubber.glided + 0.05);
  });
});
