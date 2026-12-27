import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

// greg (2026-12-27): R-01 jumps folded up too, and copes with whatever is low above it.
const block = (id: string, position: Entity['position'], size: Entity['size']): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid: true }) as Entity;
/** A slab over R-01's start whose underside is `low` high, `depth` along z. */
const roof = (low: number, depth = 1.2) => block('roof', [0, low + 0.05, 2], [2, 0.1, depth]);

function folded(entities: Entity[] = [], settings: object = {}) {
  const shell = createClosedRoom('jump', 'Saut', { width: 6, depth: 6, height: 2.6 });
  const world = new World(roomSchema.parse({ ...shell, settings: { ...shell.settings, ...settings }, spawn: [0, 0, 2], entities: [...shell.entities, ...entities] }));
  expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
  return world;
}
/** Height of R-01 at each tick of a jump, driving on or not. */
const flight = (world: World, drive = 0, ticks = 40) => Array.from({ length: ticks }, () => { world.drive(drive, 0, 1 / 30); return world.player[1]; });
/** Up then down, never up again: no trembling. */
function expectOneArc(heights: readonly number[]) {
  const top = heights.indexOf(Math.max(...heights));
  heights.forEach((height, i) => { if (i) expect(i <= top ? height >= heights[i - 1]! - 1e-9 : height <= heights[i - 1]! + 1e-9, `image ${i}`).toBe(true); });
}

describe('saut en mode compact', () => {
  it('saute aussi haut que debout, et monte replié sur un rebord de 40 cm', () => {
    const world = folded();
    expect(world.apply({ type: 'jump' })).toBe(true);
    const heights = flight(world);
    expect(Math.max(...heights)).toBeGreaterThan(0.3);
    expect(heights.at(-1)).toBe(0);
    const ledge = folded([block('ledge', [0, 0.2, 0.3], [2, 0.4, 2])]);
    flight(ledge, 1, 20);
    ledge.apply({ type: 'jump' });
    flight(ledge, 1, 20);
    expect(ledge.player[1]).toBeCloseTo(0.4, 6);
    expect(ledge.body.mode).toBe('compact');
  });

  it('dans un conduit ordinaire ou sous une planche juste au-dessus : le saut ne part pas, rien ne bouge', () => {
    // R-01 folded is 28 cm high; the inside of a duct is 33 cm.
    for (const low of [0.29, 0.33]) {
      const under = folded([roof(low)]);
      for (const power of [0, 1]) expect(under.apply({ type: 'jump', power })).toBe(false);
      expect(flight(under).every(height => height === 0)).toBe(true);
      expect(under.airborne).toBe(false);
    }
  });

  it('sous un plafond bas : le saut s’arrête dessous, sans le toucher ni trembler, immobile ou en roulant', () => {
    for (const low of [0.4, 0.45, 0.6]) for (const drive of [0, 1]) for (const power of [0, 1]) {
      const world = folded([roof(low, 6)]);
      expect(world.apply({ type: 'jump', power })).toBe(true);
      const heights = flight(world, drive, 60);
      expect(Math.max(...heights)).toBeGreaterThan(0.05);
      expect(Math.max(...heights) + world.body.height).toBeLessThanOrEqual(low + 1e-9);
      expectOneArc(heights);
      expect(heights.at(-1)).toBe(0);
    }
  });

  it('sauté devant une table basse : il ne la traverse pas, retombe et passe dessous', () => {
    const world = folded([block('table', [0, 0.4, 0.6], [2, 0.1, 1.2])]);
    flight(world, 1, 4);
    world.apply({ type: 'jump', power: 1 });
    for (let i = 0; i < 80; i++) {
      world.drive(1, 0, 1 / 30);
      const [, y, z] = world.player;
      const over = z - 0.2 < 1.2 - 1e-6 && z + 0.2 > 1e-6;
      if (over) expect(y + world.body.height <= 0.35 + 1e-6 || y >= 0.45 - 1e-6, `y ${y} z ${z}`).toBe(true);
    }
    expect(world.player[2]).toBeLessThan(0);
  });

  it('sans la place, il ne se redresse pas : au sol, en plein saut, ni la tête seule ; dehors, il se redresse', () => {
    const free = folded();
    expect(free.apply({ type: 'jump' })).toBe(true);
    // Up in the air with room above: it stands up, and lands well.
    flight(free, 0, 5);
    expect(free.apply({ type: 'mode', mode: 'tall' })).toBe(true);
    expect(flight(free).at(-1)).toBe(0);
    // Under a slab it jumps to just below: no room to stand up in the air, enough once down.
    const under = folded([roof(0.45, 6)]);
    under.apply({ type: 'jump' });
    let refused = false;
    for (let i = 0; i < 12; i++) {
      under.drive(0, 0, 1 / 30);
      if (under.player[1] + 0.4 > 0.45) { expect(under.apply({ type: 'mode', mode: 'tall' })).toBe(false); expect(under.modeRefusal('tall')).toBe('space'); refused = true; }
      expect(under.apply({ type: 'head', direction: 1 })).toBe(false);
    }
    expect(refused).toBe(true);
    expect(flight(under).at(-1)).toBe(0);
    expect(under.apply({ type: 'mode', mode: 'tall' })).toBe(true);
  });

  it('sur une rampe et au-dessus : la vue de la tête repliée suit le saut sans à-coup', () => {
    const ramp = { ...block('ramp', [0, 0.3, 0.4], [1.2, 0.6, 2]), shape: 'ramp', slope: '-z', solid: false } as Entity;
    for (const [z, turned] of [[2, false], [0.6, false], [0.4, true]] as const) for (const power of [0, 1]) for (const drive of [0, 1]) {
      const world = folded([ramp, block('palier', [0, 0.3, -1.6], [2, 0.6, 2])]);
      world.player[2] = z;
      if (z < 2) world.player[1] = 0.6;
      if (turned) world.heading = Math.PI;
      flight(world, 0, 30);
      const head = () => [world.headDip, world.headTilt] as const;
      let last = head();
      expect(world.apply({ type: 'jump', power }), `z ${z}`).toBe(true);
      for (let i = 0; i < 40; i++) {
        world.drive(drive, 0, 1 / 30);
        const next = head();
        expect(Math.abs(next[0] - last[0]), `descente de l’œil, z ${z}, image ${i}`).toBeLessThan(0.05);
        expect(Math.abs(next[1] - last[1]), `inclinaison, z ${z}, image ${i}`).toBeLessThan(0.15);
        last = next;
      }
    }
  });

  it('le saut gagné avec une disquette se gagne aussi en compact', () => {
    const world = folded([], { capabilities: { jump: 'disk' } });
    expect(world.apply({ type: 'jump' })).toBe(false);
    expect(world.can('jump')).toBe(false);
  });
});
