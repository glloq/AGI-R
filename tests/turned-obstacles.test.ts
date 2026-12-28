// docs/224, ADR 0296 : l'obstacle d'un solide qu'une animation fait tourner tourne avec lui.
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { turnedObstacles } from '../src/content/animation/turning';
import { turnedOf } from '../src/content/collision-bodies';
import { World } from '../src/runtime/world';
import { createClosedRoom } from '../src/content/room-builder';
import { boxesMeet } from '../src/runtime/boxes2d';

const DT = 1 / 30;
type Json = Record<string, unknown>;
const solid = (id: string, position: number[], size: number[], more: Json = {}): Json => ({ id, label: id.toUpperCase(), position, size, color: '#dd9922', solid: true, ...more });
const keys = (target: string, to: number[], more: Json = {}): Json => ({ id: `t-${target}`, type: 'keys', targets: [target], property: 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: to }], ...more });
const spin = (target: string, axis: string, speed: number): Json => ({ id: `s-${target}`, type: 'behaviour', targets: [target], property: 'transform.rotation', behaviour: 'spin', params: { axis, speed }, start: 0 });
const clip = (id: string, tracks: Json[], more: Json = {}): Json => ({ id, label: id, duration: 1, loop: 'none', end: 'hold', autoplay: true, tracks, ...more });
const room = (entities: Json[], clips: Json[], spawn = [0, 0, 5]) => {
  const base = createClosedRoom('tourne', 'Tourne', { width: 12, depth: 12, height: 3 });
  return { ...base, spawn, entities: [...base.entities, ...entities] as typeof base.entities, animations: { clips } } as Json;
};
const run = (world: World, seconds: number, throttle = 0) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) { world.drive(throttle, 0, DT); }
};
/** R-01 dans la boîte exacte de ce solide. */
const inside = (world: World, id: string) => {
  const box = turnedOf(world.bodies.find(body => body.id === id && turnedOf(body))!)!;
  const { radius } = world.size, [x, y, z] = world.player;
  return box.meets(x, y + 0.07 + (world.body.height - 0.07) / 2, z, radius, (world.body.height - 0.07) / 2, radius);
};
const barrier = solid('barriere', [0, 0.25, 2], [3, 0.12, 0.1]);
const lift = keys('barriere', [0, 0, 85], { pivot: [-1.5, 0, 0] });

describe('la boîte tournée', () => {
  it('suit la matrice de Three.js, et ses cellules la couvrent de près', () => {
    const world = new World(room([barrier], [clip('leve', [keys('barriere', [20, 35, 50], { pivot: [-1.5, 0.2, 0] })])]));
    run(world, 1.2);
    const cells = world.bodies.filter(body => turnedOf(body) && body.position[1] > -100);
    const box = turnedOf(cells[0]!)!;
    const euler = new T.Euler(20 * Math.PI / 180, 35 * Math.PI / 180, 50 * Math.PI / 180, 'XYZ');
    const pivot = new T.Vector3(-1.5, 0.45, 2);
    for (let i = 0; i < 8; i++) {
      const corner = new T.Vector3((i & 1 ? 1.5 : -1.5), 0.25 + (i & 2 ? 0.06 : -0.06), 2 + (i & 4 ? 0.05 : -0.05)).sub(pivot).applyEuler(euler).add(pivot);
      expect(corner.toArray().map((value, axis) => Math.abs(value - box.corners[i * 3 + axis]!) < 1e-9)).toEqual([true, true, true]);
    }
    // Chaque point de la boîte est dans une cellule.
    for (let i = 0; i < 200; i++) {
      const p = new T.Vector3(((i * 7) % 20) / 20 * 3 - 1.5, 0.25 + ((i % 5) / 4 - 0.5) * 0.12, 2 + ((i % 3) / 2 - 0.5) * 0.1).sub(pivot).applyEuler(euler).add(pivot).toArray();
      expect(cells.some(cell => p.every((value, axis) => Math.abs(value - cell.position[axis]!) <= cell.size[axis]! / 2 + 1e-9))).toBe(true);
    }
  });

  it('se croise comme deux boîtes vues de dessus quand elle tourne à plat', () => {
    const world = new World(room([barrier], [clip('tour', [keys('barriere', [0, 40, 0])])]));
    run(world, 1.2);
    const box = turnedOf(world.bodies.find(body => turnedOf(body))!)!;
    let met = 0;
    for (let i = 0; i < 400; i++) {
      const x = (i % 20) / 5 - 2, z = 2 + Math.floor(i / 20) / 5 - 2, yaw = i;
      const flat = boxesMeet(0, 2, 1.5, 0.05, 40 * Math.PI / 180, x, z, 0.3, 0.2, yaw);
      expect(box.meets(x, 0.25, z, 0.3, 0.2, 0.2, yaw)).toBe(flat);
      if (flat) met++;
    }
    expect(met).toBeGreaterThan(20);
    expect(box.meets(0, 1, 2, 0.3, 0.2, 0.2)).toBe(false);
  });
});

describe('R-01 devant un solide qui tourne', () => {
  it('une barrière baissée l’arrête, levée elle le laisse passer', () => {
    const shut = new World(room([barrier], []));
    run(shut, 6, 1);
    expect(shut.player[2]).toBeGreaterThan(2);
    const open = new World(room([barrier], [clip('leve', [lift])]));
    run(open, 1.1);
    run(open, 6, 1);
    expect(open.player[2]).toBeLessThan(1);
  });

  it('un bras le bloque là où il est venu, et plus là où il était', () => {
    // Le long de X, il barre le passage de R-01 en x 0 ; tourné d’un quart, il est le long de Z en x 1,5.
    const arm = solid('bras', [0, 0.4, 2], [3, 0.8, 0.1]);
    const world = new World(room([arm], [clip('quart', [keys('bras', [0, 90, 0], { pivot: [1.5, 0, 0] })])]));
    run(world, 1.1);
    run(world, 6, 1);
    expect(world.player[2]).toBeLessThan(1);
    const there = new World(room([arm], [clip('quart', [keys('bras', [0, 90, 0], { pivot: [1.5, 0, 0] })])], [1.5, 0, 6]));
    run(there, 1.1);
    run(there, 6, 1);
    expect(there.player[2]).toBeGreaterThan(3.5);
  });

  it('s’arrête devant lui au lieu de l’écraser, et repart quand il s’en va', () => {
    const world = new World(room([solid('pale', [0, 0.4, 0], [4, 0.6, 0.2])], [clip('pales', [spin('pale', 'y', 60)], { loop: 'loop', duration: 6 })], [0, 0, 1.2]));
    let still = 0, last = '';
    for (let i = 0; i < 300; i++) {
      world.drive(0, 0, DT);
      expect(inside(world, 'pale')).toBe(false);
      const at = String(world.animation!.turns.get('pale')!.angles[1]);
      still = at === last ? still + 1 : 0;
      last = at;
    }
    expect(still).toBeGreaterThan(100);
    // R-01 n’est pas coincé : il recule, la pale repart.
    run(world, 3, -1);
    run(world, 1);
    expect(String(world.animation!.turns.get('pale')!.angles[1])).not.toBe(last);
    expect(world.player[2]).toBeGreaterThan(2);
  });

  it('jamais dedans ni coincé, en roulant contre une pale qui tourne', () => {
    const world = new World(room([solid('pale', [0, 0.4, 0], [3, 0.6, 0.12])], [clip('pales', [spin('pale', 'y', 70)], { loop: 'loop', duration: 6 })], [0.6, 0, 3]));
    for (let i = 0; i < 1500; i++) {
      world.drive(i % 200 < 120 ? 1 : -1, (i % 90) / 45 - 1, DT);
      expect(inside(world, 'pale')).toBe(false);
    }
  });

  it('emporte R-01 posé dessus quand il tourne à plat', () => {
    const world = new World(room([solid('plateau', [0, 0.15, 0], [3, 0.3, 1])], [clip('tourne', [keys('plateau', [0, 90, 0])], { delay: 0.5 })], [1, 0.3, 0]));
    const heading = world.heading;
    run(world, 1.8);
    expect(world.player[0]).toBeCloseTo(0, 2);
    expect(world.player[2]).toBeCloseTo(-1, 2);
    expect(world.player[1]).toBeCloseTo(0.3, 3);
    expect(Math.atan2(Math.sin(world.heading - heading), Math.cos(world.heading - heading))).toBeCloseTo(Math.PI / 2, 2);
  });

  it('un pont-levis baissé porte R-01 au-dessus du sol', () => {
    const bridge = solid('pont', [0, 1.45, 1], [1.2, 2.5, 0.1]);
    const world = new World(room([bridge, solid('quai', [0, 0.1, 2], [1.4, 0.2, 2]), solid('rive', [0, 0.1, -2.4], [1.4, 0.2, 2])], [clip('baisse', [keys('pont', [-90, 0, 0], { pivot: [0, -1.25, 0] })])], [0, 0.2, 2.6]));
    run(world, 1.2);
    let lowest = Infinity;
    for (let i = 0; i < 150; i++) { world.drive(1, 0, DT); if (Math.abs(world.player[2]) < 0.6) lowest = Math.min(lowest, world.player[1]); }
    expect(lowest).toBeGreaterThan(0.2);
    expect(world.player[2]).toBeLessThan(-0.6);
  });
});

describe('les autres', () => {
  it('une caisse arrête l’obstacle qui tourne, et se pousse encore', () => {
    const crate = solid('caisse', [0, 0.2, 1.2], [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 3 } });
    const world = new World(room([crate, solid('pale', [0, 0.4, 0], [4, 0.6, 0.2])], [clip('pales', [spin('pale', 'y', 60)], { loop: 'loop', duration: 6 })], [-1.2, 0, 1.2]));
    run(world, 4);
    const stopped = world.animation!.turns.get('pale')!.angles[1];
    run(world, 1);
    expect(world.animation!.turns.get('pale')!.angles[1]).toBe(stopped);
    world.heading = Math.PI;
    const before = world.position(world.room.entities.find(entity => entity.id === 'caisse')!)[2];
    world.player[0] = 0; world.player[2] = 1.2 - 0.2 - world.size.radius - 0.02;
    expect(before).toBeCloseTo(1.2, 3);
  });

  it('la vue passe ou s’arrête là où la barrière est vraiment', () => {
    const wall = solid('panneau', [0, 1, 2], [3, 2, 0.1]);
    const world = new World(room([wall], [clip('ouvre', [keys('panneau', [0, 90, 0], { pivot: [-1.5, 0, 0] })])]));
    expect(world.obstruction([0, 1, 4], [0, 1, 0])).toBeLessThan(1);
    run(world, 1.2);
    expect(world.obstruction([0, 1, 4], [0, 1, 0])).toBe(1);
    expect(world.obstruction([-3, 1, 1], [0, 1, 1])).toBeLessThan(1);
  });

  it('un solide attaché à un support qui tourne le suit', () => {
    const mast = solid('mat', [0, 1, 2], [0.2, 2, 0.2], { solid: false });
    const arm = solid('bras', [1, 0.4, 2], [1.8, 0.6, 0.1], { parent: 'mat' });
    const world = new World(room([mast, arm], [clip('quart', [keys('mat', [0, 180, 0])])], [1, 0, 5]));
    run(world, 1.2);
    run(world, 6, 1);
    expect(world.player[2]).toBeLessThan(1);
    expect(world.position(world.room.entities.find(entity => entity.id === 'bras')!)[0]).toBeCloseTo(-1, 6);
  });
});

describe('sauvegarde', () => {
  it('reprend au même angle, tenu par R-01 ou non', () => {
    const data = room([solid('pale', [0, 0.4, 0], [4, 0.6, 0.2])], [clip('pales', [spin('pale', 'y', 60)], { loop: 'loop', duration: 6 })], [0, 0, 1.2]);
    for (const seconds of [0.3, 4]) {
      const world = new World(data);
      run(world, seconds);
      const again = World.restore(data, JSON.parse(JSON.stringify(world.snapshot())))!;
      expect(again).toBeDefined();
      expect(again.bodies.map(body => [...body.position, ...body.size])).toEqual(world.bodies.map(body => [...body.position, ...body.size]));
    }
  });
});

describe('ce qui garde sa boîte', () => {
  const found = (entity: Json, track: Json) => turnedObstacles([entity] as never, [{ ...clip('c', [{ enabled: true, ...track }]) }] as never)?.solids.size ?? 0;
  it('une roue qui tourne sur elle-même, un objet sans obstacle, un objet qui a un mécanisme', () => {
    expect(found(solid('roue', [0, 1, 0], [1, 1, 0.1]), spin('roue', 'z', 90))).toBe(0);
    expect(found(solid('roue', [0, 1, 0], [1, 1, 0.1]), spin('roue', 'x', 90))).toBe(1);
    expect(found(solid('roue', [0, 1, 0], [1, 1, 0.1], { colliders: [{ min: [0, 0.4, 0], max: [1, 0.6, 1] }] }), spin('roue', 'z', 90))).toBe(1);
    expect(found(solid('roue', [0, 1, 0], [1, 0.2, 0.1], { solid: false }), spin('roue', 'z', 90))).toBe(0);
    expect(found(solid('tapis', [0, 1, 0], [1, 0.2, 0.1], { mechanism: { type: 'conveyor' } }), spin('tapis', 'z', 90))).toBe(0);
  });
});
