import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { usineRoom } from '../src/content/maps/usine';
import { lineEntities } from '../src/content/conveyor-line';
import { World } from '../src/runtime/world';

const TICK = 1 / 60;
const run = (world: World, seconds: number, each?: (time: number) => void) => {
  for (let k = 0; k < seconds / TICK; k++) { world.step(0, 0, TICK); each?.(k * TICK); }
};
const usine = (() => { let made: ReturnType<typeof usineRoom> | undefined; return () => (made ??= usineRoom()); })();
/** The factory, its line already started. */
const started = () => {
  const room = usine();
  return new World({ ...room, entities: room.entities.map(entity => entity.id === 'marche' ? { ...entity, mechanism: { type: 'switch', initial: true } } as Entity : entity) });
};
const carrying = (world: World) => world.parts!.parts.filter(part => part.state === 'carried');
const at = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);

/** A small room with these objects, for one rule at a time. */
const small = (entities: object[], links: object[] = []) => new World(roomSchema.parse({
  schemaVersion: usine().schemaVersion, id: 'essai', title: 'Essai', spawn: [0, 0, 6],
  entities: [{ id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [16, 0.1, 16], color: '#888888', solid: true }, ...entities], links,
}));
const belt = (id: string, x: number, z: number, length: number, axis: 'x' | 'z' = 'x') => ({ id, label: id, position: [x, 0.45, z], size: axis === 'x' ? [length, 0.1, 0.6] : [0.6, 0.1, length], color: '#444444', solid: true, mechanism: { type: 'conveyor', axis, speed: 0.6 } });
const source = (id: string, x: number, z: number, more: object = {}) => ({ id, label: id, position: [x, 2, z], size: [0.7, 1, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cone', colors: ['#ff0000', '#00ff00'], count: 5, every: 2, size: 0.3, ...more } });

describe('the pieces of a production line', () => {
  it('drops the pieces of a source one by one, in the colours of its palette, and stops with its input', () => {
    const world = small([belt('tapis', 0, 0, 6), source('source', -2, 0)]);
    run(world, 7);
    const out = world.parts!.parts.filter(part => part.state === 'belt');
    expect(out.length).toBeGreaterThanOrEqual(3);
    for (const part of out) expect(['#ff0000', '#00ff00']).toContain(part.color);
    expect(world.parts!.parts).toHaveLength(5);

    const off = small([belt('tapis', 0, 0, 6), source('source', -2, 0), { id: 'marche', label: 'Marche', position: [4, 0.5, 4], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'switch', initial: false } }], [{ from: 'marche', to: 'source' }]);
    run(off, 7);
    expect(off.parts!.parts.every(part => part.state === 'waiting')).toBe(true);
  });

  it('takes the pieces round a curved belt, drawn to its middle and square again after it (docs/223)', () => {
    for (const side of [1, -1]) {
      const line = lineEntities({ id: 'l', points: [[-3, 0.5, 0], [1, 0.5, 0], [1, 0.5, 4 * side]], curve: { radius: 0.8, bank: 10 } });
      const world = small([...line, source('source', -2.5, 0, { shape: 'cube', count: 3, every: 2 })]);
      let turned = 0, off = 0;
      run(world, 12, () => {
        for (const part of world.parts!.parts) if (part.state === 'belt' && part.at[0] > 0.25 && Math.abs(part.at[2]) < 0.75) {
          turned = Math.max(turned, Math.abs(part.yaw));
          off = Math.max(off, Math.abs(Math.hypot(part.at[0] - 0.2, part.at[2] - 0.8 * side) - 0.8));
        }
      });
      const last = world.parts!.parts.find(part => part.state === 'belt' && Math.abs(part.at[2]) > 1);
      expect(last, `${side}`).toBeDefined();
      expect(last!.at[0]).toBeCloseTo(1, 1);
      expect(last!.yaw).toBe(0);
      expect(turned).toBeGreaterThan(1);
      expect(off).toBeLessThan(0.05);
    }
  });

  it('changes the shape and the colour in a station', () => {
    const world = small([belt('tapis', 0, 0, 6), source('source', -2, 0, { count: 1 }), { id: 'presse', label: 'Presse', position: [0, 0.7, 0], size: [1, 1.4, 1], color: '#cc3333', solid: false, mechanism: { type: 'part-station', shape: 'cube', color: '#ffffff', seconds: 1 } }]);
    const [part] = world.parts!.parts;
    run(world, 3);
    expect(part).toMatchObject({ shape: 'cone' });
    run(world, 4);
    expect(part).toMatchObject({ shape: 'cube', color: '#ffffff' });
  });

  it('takes the pieces that fall into a machine from above, one at a time, and lets them out under it', () => {
    const world = small([
      { ...belt('haut', -2, 0, 3), position: [-2, 2.45, 0] }, belt('bas', 3, 0, 9),
      { ...source('source', -3, 0, { count: 4, every: 1 }), position: [-3, 3.5, 0] },
      { id: 'broyeur', label: 'Broyeur', position: [-0.2, 1.1, 0], size: [1.3, 2.2, 1.1], color: '#6f7a55', solid: false, mechanism: { type: 'part-station', passage: 'top', seconds: 3, shape: 'granules' } },
    ]);
    let inside = 0, floor = 0;
    run(world, 18, () => {
      const { parts } = world.parts!;
      inside = Math.max(inside, parts.filter(part => part.state === 'station' || (part.state === 'falling' && part.at[1] > 2.3 && part.at[0] > -0.5)).length);
      floor = Math.max(floor, parts.filter(part => part.state === 'floor').length);
      // What waits its turn stays on the upper belt.
      for (const part of parts) if (part.at[1] > 2.3 && part.state === 'belt') expect(part.shape).toBe('cone');
    });
    expect(inside).toBe(1);
    expect(floor).toBe(0);
    expect(world.parts!.parts.filter(part => part.shape === 'granules' && part.at[1] < 1).length).toBeGreaterThanOrEqual(3);
  });

  it('works on several pieces that cross a machine without a stop, their colour changing on the way', () => {
    const world = small([belt('tapis', 0, 0, 9), source('source', -4, 0, { count: 5, every: 1.5 }), { id: 'four', label: 'Four', position: [0, 0.7, 0], size: [3.2, 1.4, 1], color: '#c4622d', solid: false, mechanism: { type: 'part-station', passage: 'through', color: '#0000ff', seconds: 8 } }]);
    const first = world.parts!.parts[0]!;
    let together = 0, stopped = 0, before = first.at[0], entered = 0, left = 0;
    const colours = new Set<string>();
    run(world, 20, time => {
      together = Math.max(together, world.parts!.parts.filter(part => part.state === 'belt' && Math.abs(part.at[0]) < 1.6).length);
      if (first.state === 'belt' && Math.abs(first.at[0]) < 1.55) { colours.add(first.color); if (first.at[0] - before < 1e-6) stopped++; }
      if (!entered && first.at[0] > -1.6 && first.state === 'belt') entered = time;
      if (!left && first.at[0] > 1.6) left = time;
      before = first.at[0];
    });
    expect(together).toBeGreaterThan(1);
    expect(stopped).toBe(0);
    expect(left - entered).toBeCloseTo(8, 0);
    expect(colours.size).toBeGreaterThan(8);
    expect(first.color).toBe('#0000ff');
  });

  it('holds the pieces inside a machine they cross while it is stopped, and the next ones before it', () => {
    const world = small([belt('tapis', 0, 0, 9), source('source', -4, 0, { count: 5, every: 1.5 }), { id: 'marche', label: 'Marche', position: [0, 1, 3], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'switch', initial: false } },
      { id: 'lavage', label: 'Lavage', position: [0, 0.7, 0], size: [1.4, 1.4, 1], color: '#4d9bd6', solid: false, mechanism: { type: 'part-station', passage: 'through', color: '#0000ff', seconds: 2 } }], [{ from: 'marche', to: 'lavage' }]);
    run(world, 20, () => {
      for (const part of world.parts!.parts) if (part.state === 'belt') { expect(part.at[0]).toBeLessThan(0.7); expect(part.color).not.toBe('#0000ff'); }
    });
    expect(world.parts!.parts.some(part => part.state === 'belt' && Math.abs(part.at[0]) < 0.7)).toBe(true);
  });

  it('never lets two pieces overlap at a junction, and lets both belts through', () => {
    const world = small([
      belt('ligne', 0, 0, 8), belt('affluent', 0, -1.65, 2.7, 'z'),
      source('a', -3, 0, { count: 8, every: 1.2 }), source('b', 0, -2.4, { count: 8, every: 1.2 }),
      { id: 'croisement', label: 'Croisement', position: [0, 0.65, 0], size: [0.6, 0.5, 0.6], color: '#00ffff', solid: false, mechanism: { type: 'part-merge', mode: 'alternate' } },
      { id: 'fin', label: 'Fin', position: [3.6, 0.7, 0], size: [0.5, 1, 1], color: '#00ffff', solid: false, mechanism: { type: 'part-exit' } },
    ]);
    const gone = new Set<number>();
    let worst = 0;
    run(world, 40, () => {
      const live = world.parts!.parts.filter(part => part.state === 'belt');
      for (const [k, one] of live.entries()) {
        if (one.at[0] > 2.5) gone.add(one.source);
        for (const other of live.slice(k + 1)) worst = Math.max(worst, Math.min(...([0, 1, 2] as const).map(axis => one.size - Math.abs(one.at[axis] - other.at[axis]))));
      }
    });
    expect(gone.size).toBe(2);
    expect(worst).toBeLessThan(0.01);
  });
});

describe('the Usine map', () => {
  // One long game for the round of the truck: everything below reads what it saw.
  it('loads trucks of six pallets and gets empty ones from the AGV, with a fixed number of pieces', () => {
    const world = started();
    const total = world.parts!.parts.length;
    const trips: number[] = [];
    let away = false, landed = 0, fullest = 0, back = 0, brought = 0;
    run(world, 420, time => {
      const x = at(world, 'camion')[0];
      const load = carrying(world).filter(part => Math.hypot(part.at[0] - x, part.at[2] - at(world, 'camion')[2]) < 2.5).length;
      if (x > 20 && !away) { away = true; trips.push(time); fullest = Math.max(fullest, load); }
      if (x < 18.5 && away) { away = false; }
      if (away) back = Math.max(back, world.parts!.pallets.filter(pallet => pallet.state === 'carried' && !pallet.used && Math.abs(pallet.at[0] - x) < 0.2).length);
      brought = Math.max(brought, world.parts!.pallets.filter(pallet => pallet.state === 'carried' && !pallet.used && Math.abs(pallet.at[0] - at(world, 'agv-palettes')[0]) < 0.2 && pallet.at[2] < -3.5).length);
      landed = Math.max(landed, world.parts!.parts.filter(part => part.state === 'floor').length);
    });
    expect(trips.length).toBeGreaterThanOrEqual(1);
    expect(fullest).toBe(48);
    expect(back).toBe(0);
    expect(brought).toBe(6);
    expect(landed).toBe(0);
    expect(world.parts!.parts).toHaveLength(total);
    expect(world.active('livraison')).toBe(true);
    // Everything carried is white cubes.
    for (const part of carrying(world)) expect(part).toMatchObject({ shape: 'cube', color: '#f4f5f3' });
  }, 60000);

  it('keeps the gates of the truck shut for R-01 outside, and lets it out from inside', () => {
    const inside = started();
    inside.player[0] = 23.2; inside.player[2] = 3;
    run(inside, 2);
    expect(inside.active('ouvre-nord')).toBe(true);
    const outside = started();
    run(outside, 5);
    outside.player[0] = 18; outside.player[2] = -6;
    run(outside, 2);
    expect(outside.active('ouvre-nord')).toBe(false);
  });

  it('goes on the same after a save', () => {
    const one = started();
    run(one, 100);
    const two = World.restore(one.room, structuredClone(one.snapshot()))!;
    run(one, 20); run(two, 20);
    expect(two.parts!.snapshot()).toEqual(one.parts!.snapshot());
  }, 30000);

  it('stops whole with the emergency button, and empties itself with its arrivals shut', () => {
    const flip = (world: World, id: string, on: boolean) => new World({ ...world.room, entities: world.room.entities.map(entity => entity.id === id ? { ...entity, mechanism: { type: 'switch', initial: on } } as Entity : entity) });
    const stopped = flip(started(), 'arret-urgence', true);
    run(stopped, 10);
    expect(stopped.active('ligne-active')).toBe(false);
    expect(stopped.parts!.parts.every(part => part.state === 'waiting')).toBe(true);
    const shut = flip(started(), 'arrivees', false);
    run(shut, 10);
    expect(shut.active('ligne-active')).toBe(true);
    expect(shut.parts!.parts.every(part => part.state === 'waiting')).toBe(true);
  });

  it('has its three buttons within the reach of R-01, each the first in front of itself', () => {
    const world = new World(usine());
    for (const id of ['marche', 'arret-urgence', 'arrivees']) {
      world.player[0] = at(world, id)[0]; world.player[2] = -2.5;
      run(world, TICK);
      expect(world.nearestInteractable()?.id).toBe(id);
    }
  });

  it('waits for the visitor to start the line', () => {
    const world = new World(usine());
    run(world, 10);
    expect(world.parts!.parts.every(part => part.state === 'waiting')).toBe(true);
  });

  it.each([['a vehicle that only brings empty pallets', { onto: [], empties: ['agv'] }], ['the vehicle it loads', { onto: ['agv'] }]])('refills the pile of an arm with forks from %s', (_, work) => {
    const agv = { id: 'agv', label: 'AGV', model: 'pallet-agv', position: [2, 0.15, 0], size: [0.9, 0.3, 0.9], color: '#e8792b', solid: true };
    const world = small([
      agv, { ...agv, id: 'place', label: 'Place', model: 'pallet-place', position: [-2, 0.05, 0], size: [1, 0.1, 1], solid: false },
      { id: 'pile', label: 'Pile', position: [0, 0.3, 2], size: [0.8, 0.6, 0.8], color: '#d7b47a', solid: true, mechanism: { type: 'part-stock', count: 4, low: 3 } },
      { id: 'bras', label: 'Bras', position: [0, 0.8, 0], size: [0.8, 1.6, 0.8], color: '#e2a91c', solid: true, mechanism: { type: 'part-arm', ...work, from: ['place'], stock: 'pile', seconds: 2, reach: 2.8 } },
      { id: 'depot', label: 'Dépôt', position: [2, 0.6, 0], size: [1.4, 1.2, 1.4], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit', stock: 'pile' } },
    ], [{ from: 'pile', to: 'depot' }]);
    const count = (state: string) => world.parts!.pallets.filter(pallet => pallet.state === state).length;
    // One goes under the load to come: the pile is low, the vehicle gets just what is missing.
    run(world, 2.2);
    expect(count('stock')).toBe(3);
    run(world, 8);
    expect(count('stock')).toBe(4);
    if ('empties' in work) expect(count('carried')).toBe(1);
  });
});
