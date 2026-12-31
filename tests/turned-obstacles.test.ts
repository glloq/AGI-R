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

const crate = (id: string, position: number[], more: Json = {}): Json => solid(id, position, [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 3 }, ...more });
const at = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
const yawOf = (world: World, id: string) => (world as unknown as { blocks: { angle(entity: unknown): number } }).blocks.angle(world.room.entities.find(entity => entity.id === id)!);
/** Une caisse dans la boîte exacte de ce solide. */
const caught = (world: World, id: string, block: string) => {
  const [x, y, z] = at(world, block);
  return world.bodies.some(body => body.id === id && turnedOf(body)?.meets(x, y, z, 0.2, 0.2, 0.2, yawOf(world, block)));
};
const angle = (world: World, id: string, axis = 1) => world.animation!.turns.get(id)!.angles[axis]!;

describe('un solide qui penche emporte R-01', () => {
  // Une dalle dont le bord +z est posé près du sol ; son pivot est au bord −z.
  const slab = (more: Json = {}) => solid('dalle', [0, 0.45, 0], [2, 0.1, 3], more);
  it('monte, descend et le couche sur la pente, sans glisser sous lui', () => {
    const world = new World(room([slab()], [clip('bascule', [keys('dalle', [-20, 0, 0], { pivot: [0, 0, -1.5] })], { loop: 'ping-pong', delay: 0.3 })], [0, 0.5, 0.8]));
    const box = turnedOf(world.bodies.find(body => turnedOf(body))!)!;
    let highest = 0, leaned = 0;
    for (let i = 0; i < 200; i++) {
      world.drive(0, 0, DT);
      const [x, y, z] = world.player;
      expect(Math.abs(box.top(x, z) - y)).toBeLessThan(0.02);
      // Il reste au même endroit de la dalle : 2,3 m du pivot.
      expect(Math.hypot(y - 0.45, z + 1.5)).toBeCloseTo(Math.hypot(0.05, 2.3), 2);
      highest = Math.max(highest, y);
      leaned = Math.max(leaned, Math.abs(world.groundPitch()));
    }
    expect(world.trackSamples().left.front).toBe(world.trackSamples().left.rear);
    expect(highest).toBeGreaterThan(1.1);
    expect(leaned).toBeCloseTo(20 * Math.PI / 180, 1);
  });

  it('il roule dessus dans les deux sens, comme sur une rampe', () => {
    const tilt = keys('dalle', [-15, 0, 0]);
    const world = new World(room([solid('dalle', [0, 0.35, 0], [2, 0.1, 3])], [clip('penche', [tilt])], [0, 0, 5]));
    run(world, 1.2);
    world.player[2] = -4;
    world.heading = Math.PI;
    let top = 0;
    for (let i = 0; i < 300 && world.player[2] < 1; i++) { world.drive(1, 0, DT); top = Math.max(top, world.player[1]); }
    expect(world.player[2]).toBeGreaterThan(0.99);
    expect(top).toBeGreaterThan(0.55);
    for (let i = 0; i < 300 && world.player[2] > -3; i++) world.drive(-1, 0, DT);
    expect(world.player[2]).toBeLessThan(-2.9);
    expect(world.player[1]).toBeCloseTo(0, 6);
  });

  it('trop penché, il le laisse glisser, sans jamais l’écraser ni rester bloqué', () => {
    const world = new World(room([slab()], [clip('leve', [keys('dalle', [-80, 0, 0], { pivot: [0, 0, -1.5] })], { duration: 3, delay: 0.3 })], [0, 0.5, 0]));
    for (let i = 0; i < 400; i++) {
      world.drive(0, 0, DT);
      if (!turnedOf(world.bodies.find(body => turnedOf(body))!)!.lean) expect(inside(world, 'dalle')).toBe(false);
    }
    expect(world.player[1]).toBeLessThan(0.6);
    run(world, 3, 1);
    run(world, 3);
    expect(angle(world, 'dalle', 0)).toBeCloseTo(-80, 3);
  });

  it('une bascule qui descend sur R-01 s’arrête au lieu de l’écraser', () => {
    const world = new World(room([solid('dalle', [0, 1, 0], [2, 0.1, 3])], [clip('penche', [keys('dalle', [40, 0, 0])])], [0, 0, 1.2]));
    run(world, 3);
    expect(inside(world, 'dalle')).toBe(false);
    expect(world.player[1]).toBeCloseTo(0, 6);
    expect(angle(world, 'dalle', 0)).toBeLessThan(39);
  });
});

describe('les caisses et un solide qui tourne', () => {
  const blade = solid('pale', [0, 0.4, 0], [4, 0.6, 0.2]);
  const turning = clip('pales', [spin('pale', 'y', 60)], { loop: 'loop', duration: 6 });
  it('une caisse est poussée hors du chemin, la pale ne s’arrête pas', () => {
    const world = new World(room([blade, crate('caisse', [0, 0.2, 1.2])], [turning], [5, 0, 5]));
    let still = 0, last = NaN;
    for (let i = 0; i < 400; i++) {
      world.drive(0, 0, DT);
      expect(caught(world, 'pale', 'caisse')).toBe(false);
      if (angle(world, 'pale') === last) still++;
      last = angle(world, 'pale');
    }
    expect(still).toBeLessThan(3);
    const [x, y, z] = at(world, 'caisse');
    expect(Math.hypot(x, z)).toBeGreaterThan(1.7);
    expect(y).toBeCloseTo(0.2, 6);
  });

  it('une caisse coincée contre un mur l’arrête, et il repart une fois dégagée', () => {
    const wall = solid('mur', [-1.3, 0.5, 1.4], [0.2, 1, 3]);
    const world = new World(room([blade, wall, crate('caisse', [-0.9, 0.2, 1.2])], [clip('pales', [spin('pale', 'y', -60)], { loop: 'loop', duration: 6 })], [5, 0, 5]));
    run(world, 6);
    const stopped = angle(world, 'pale');
    run(world, 1);
    expect(angle(world, 'pale')).toBe(stopped);
    expect(caught(world, 'pale', 'caisse')).toBe(false);
  });

  it('une caisse poussée vers R-01 s’arrête contre lui', () => {
    const world = new World(room([blade, crate('caisse', [1.2, 0.2, -0.6])], [turning], [0.6, 0, -1.4]));
    for (let i = 0; i < 300; i++) {
      world.drive(0, 0, DT);
      const [x, , z] = at(world, 'caisse');
      expect(caught(world, 'pale', 'caisse')).toBe(false);
      expect(Math.max(Math.abs(x - world.player[0]), Math.abs(z - world.player[2]))).toBeGreaterThan(world.size.radius);
    }
  });

  it('un plateau emporte la pile posée dessus, qui tourne avec lui', () => {
    const plate = solid('plateau', [0, 0.15, 0], [3, 0.3, 1.2]);
    const world = new World(room([plate, crate('bas', [1, 0.5, 0]), crate('haut', [1.05, 0.9, 0])], [clip('tourne', [keys('plateau', [0, 90, 0])])], [5, 0, 5]));
    run(world, 1.5);
    expect(at(world, 'bas').map(value => Math.round(value * 1000) / 1000 + 0)).toEqual([0, 0.5, -1]);
    expect(at(world, 'haut').map(value => Math.round(value * 1000) / 1000 + 0)).toEqual([0, 0.9, -1.05]);
    expect(yawOf(world, 'bas')).toBeCloseTo(Math.PI / 2, 6);
  });

  it('une dalle qui penche monte sa caisse, qui glisse quand elle le peut', () => {
    const lift = clip('leve', [keys('dalle', [-30, 0, 0], { pivot: [0, 0, -1.5] })]);
    const slab = solid('dalle', [0, 0.45, 0], [2, 0.1, 3]);
    const stays = new World(room([slab, crate('caisse', [0, 0.7, 0.8])], [lift], [5, 0, 5]));
    run(stays, 3);
    expect(at(stays, 'caisse')[1]).toBeGreaterThan(1.5);
    const slides = new World(room([slab, crate('caisse', [0, 0.7, 0.8], { physics: { mass: 10, material: 'ice', gravity: true, slide: true } })], [lift], [5, 0, 5]));
    for (let i = 0; i < 200; i++) { slides.drive(0, 0, DT); expect(caught(slides, 'dalle', 'caisse')).toBe(false); }
    expect(at(slides, 'caisse')[2]).toBeLessThan(-1);
  });

  it('une barrière qui descend sur une caisse s’arrête dessus sans l’éjecter', () => {
    const bar = solid('barriere', [0, 1.2, 2], [3, 0.12, 0.1]);
    const world = new World(room([bar, crate('caisse', [1, 0.2, 2])], [clip('baisse', [keys('barriere', [0, 0, -40], { pivot: [-1.5, 0, 0] })])], [5, 0, 5]));
    run(world, 3);
    expect(at(world, 'caisse')).toEqual([1, 0.2, 2]);
    expect(caught(world, 'barriere', 'caisse')).toBe(false);
    expect(angle(world, 'barriere', 2)).toBeGreaterThan(-39);
  });

  it('R-01, des caisses, une pale et une bascule ensemble : personne dans personne, personne sous le sol', () => {
    const seesaw = solid('bascule', [3, 0.5, 0], [1.2, 0.1, 3]);
    const rock = clip('balance', [{ ...keys('bascule', [0, 0, 0]), keys: [{ t: 0, v: [-18, 0, 0] }, { t: 2, v: [18, 0, 0] }] }], { loop: 'ping-pong', duration: 2 });
    const world = new World(room([blade, seesaw, crate('a', [0, 0.2, 1.2]), crate('b', [0.8, 0.2, 1.7]), crate('c', [3, 0.8, 0.2])], [turning, rock], [1.5, 0, 3]));
    for (let i = 0; i < 2400; i++) {
      world.drive(i % 170 < 120 ? 1 : -1, (i % 97) / 48 - 1, DT);
      expect(inside(world, 'pale')).toBe(false);
      expect(world.player[1]).toBeGreaterThan(-1e-6);
      for (const id of ['a', 'b', 'c']) {
        expect(caught(world, 'pale', id) || caught(world, 'bascule', id), `${id} au pas ${i}`).toBe(false);
        expect(at(world, id)[1]).toBeGreaterThan(0.199);
      }
    }
  });

  it('la sauvegarde reprend au milieu d’une poussée', () => {
    const data = room([blade, crate('caisse', [0, 0.2, 1.2])], [turning], [5, 0, 5]);
    const world = new World(data);
    run(world, 1.6);
    const again = World.restore(data, JSON.parse(JSON.stringify(world.snapshot())))!;
    run(world, 2); run(again, 2);
    expect(again.snapshot().blocks).toEqual(world.snapshot().blocks);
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
