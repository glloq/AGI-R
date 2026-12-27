// Level 3 (docs/204): its document, then the shift played from the capsule to CLERK's way out.
import { FIXED_LIGHTS, plannedLights } from '../src/content/light-budget';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { withRobotStart } from '../src/apps/robot-settings';
import { checkFloorPlan } from '../src/content/floor-plan';
import { handIssues, levelIssues } from '../src/content/level-checks';
import { niveau3Room } from '../src/content/maps/niveau-3';
import { CIRCUITS } from '../src/content/maps/niveau-3/34-lumieres';
import { niveau3Plan, VIEWPOINT } from '../src/content/maps/niveau-3/commun';
import { analyzeLevel } from '../src/content/resources/analysis';
import { limitLines } from '../src/content/resources/verdict';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { routeSchema } from '../src/content/route-schema';
import { intersectBox } from '../src/core/segment';
import { AnimationBinder, type AnimatedItem } from '../src/rendering/animation/binder';
import { RoomLights } from '../src/rendering/room-lights';
import { inspectable } from '../src/runtime/affordance';
import { firstPhotoSurface, robotSight } from '../src/runtime/photo-sight';
import { World } from '../src/runtime/world';
import { drive, settle } from './complexe-kit';

const level = niveau3Room();
/** R-01 straight on the floor, without its capsule: the scene of the start is tested apart. */
const room = roomSchema.parse(withRobotStart(level, 'direct'));
const said = (world: World) => world.zia.state.posts.map(post => post.text ?? '').join('\n');

function stage(world: World, ids: string[]) {
  const scene = new T.Scene();
  const shared = new T.MeshStandardMaterial({ color: '#283646', emissiveIntensity: 0 });
  const items: AnimatedItem[] = ids.map((id) => {
    const entity = world.room.entities.find((item) => item.id === id)!;
    const object = new T.Mesh(new T.BoxGeometry(), shared);
    object.position.set(...entity.position);
    scene.add(object);
    return { entity, object };
  });
  const lights = new RoomLights(scene, world);
  lights.setBudget('normal', false);
  const binder = new AnimationBinder(lights);
  binder.bind(world.animation, items);
  return { scene, shared, items, lights, binder };
}

describe('Niveau 03 · Relève de nuit', { timeout: 60_000 }, () => {
  it('se joue de la capsule à la sortie de CLERK : alimentation, habilitation T, mémoire H03, disjoncteurs, serveurs et sortie unique', () => {
      expect(room.floorPlan!.ducts.map((d) => d.id)).toEqual(['t', 'vue', 'fin']);
  const w = new World(room);
  expect(['projector', 'photoMemory', 'gripper'].map(id => w.can(id as 'projector'))).toEqual([false, false, false]);
  // Folded all along: the ducts ask for it.
  expect(w.apply({ type: 'mode', mode: 'compact' })).toBe(true);
  const sets = room.animations!.clips.map((c) =>
    c.tracks.flatMap(t => t.type === 'keys' && t.property === 'material.emission' ? t.targets : []),
  );
  expect(sets).toHaveLength(4);
  for (const ids of sets) expect(ids.length).toBeGreaterThan(0);
  const { items, binder } = stage(w, sets.flat());
  const actives = new Set<number>();
  function verify() {
    binder.update(w.seconds);
    for (const it of items) {
      const mat = (it.object as T.Mesh).material as T.MeshStandardMaterial;
      const key = it.entity.id;
      const expected = actives.has(sets.findIndex((a) => a.includes(key)));
      if (expected) expect(mat.emissive.getHexString()).toBe(key.startsWith('neon-') ? 'ffda80' : 'ffd24a');
      expect(mat.emissiveIntensity, key).toBeCloseTo(
        expected ? (key.startsWith('rail') ? 1.6 : key.startsWith('neon-') ? 1.5 : 1.4) : 0,
        4,
      );
    }
  }
  verify();
  const go = (...pts: [number, number][]) => {
    for (const [x, z] of pts) {
      const dist = () => Math.hypot(w.player[0] - x, w.player[2] - z);
      for (let t = 0; t < 650 && dist() > 0.09; t++) {
        w.heading = Math.atan2(w.player[0] - x, w.player[2] - z);
        w.drive(1, 0, 1 / 30);
      }
      expect(dist(), JSON.stringify({ x, z, at: w.player })).toBeLessThan(0.16);
    }
  };
  function use(entity: string) {
    const e = room.entities.find((e) => e.id === entity)!;
    w.heading = Math.atan2(w.player[0] - e.position[0], w.player[2] - e.position[2]);
    for (let t = 0; t < 20; t++) w.step(0, 0, 1 / 30);
    expect(w.apply({ type: 'interact', entity }), entity).toBe(true);
    for (let t = 0; t < 180; t++) w.step(0, 0, 1 / 30);
  }
  const wait = (n = 60) => {
    for (let i = 0; i < n; i++) w.step(0, 0, 1 / 30);
  };
  const chk = (key: string, v = true) => expect(w.active(key), key + JSON.stringify(w.player)).toBe(v);
  const last = 'plan-duct-fin-hatch-1',
    first = 'plan-duct-t-hatch-1';
  chk(first, false);
  chk(last, false);
  go([0, 8], [0, 5.6], [1.5, 5.6], [1.5, -4], [0, -4], [0, -6.57]);
  use('transfo');
  chk('secteur');
  chk('secours0');
  actives.add(0);
  verify();
  chk(first, false);
  go([0, -6.5], [-1.5, -6.5], [-1.5, 1.8], [-5.8, 1.8], [-5.8, 0.45]);
  use('badge');
  go([-5.8, 1.55], [-4, 1.55]);
  w.heading = 0;
  use('clerk');
  chk(first);
  actives.add(1);
  verify();
  chk(last, false);

  go([-7, 1.8], [-8.46, 2.3]);
  use('memo-h03');
  go([-8.46, 2.52]);
  w.heading = 0;
  w.apply({ type: 'aim', yaw: 0, pitch: 0.17, roll: 0 });
  wait();
  const see = () => {
    const { eye, direction } = robotSight(w, { height: w.body.head, yaw: 0, pitch: w.body.aim[1] });
    return firstPhotoSurface(w, eye, direction)?.entity;
  };
  const clue = see();
  expect(clue?.id).toBe('fiche');
  function snap(code: string) {
    w.apply({ type: 'photo', content: { code, images: [], throwRatio: 1.5, aspect: 4 / 3 } });
  }
  if (clue?.mechanism?.type !== 'photo-clue') throw new Error('Fiche H03 hors cadre');
  const code = clue.mechanism.code;
  snap(code);
  expect(w.apply({ type: 'memorize' })).toBe(true);
  snap('autre');
  go([-7, 2.52], [-7, 1], [-7, -4], [-12, -4], [-13, -4], [-13, -4.95]);
  w.heading = 0;
  w.apply({ type: 'aim', yaw: 0, pitch: 0.15, roll: 0 });
  wait();
  expect(see()?.id).toBe('lecteur');
  const toggle = (j: number) => {
    go([-13, -5.53], [-14 + 2 * j, -5.53]);
    use('q' + j);
    go([-13, -5.53]);
  };
  toggle(1);
  toggle(0);
  chk('puissance', false);
  toggle(0);
  toggle(1);
  go([-13, -4.95]);
  w.heading = 0;
  w.apply({ type: 'aim', yaw: 0, pitch: 0.15, roll: 0 });
  wait();
  expect(w.readPhoto(see()!, 'autre')).toBe(false);
  chk('lecteur', false);
  w.apply({ type: 'projector', slot: 'last', on: true });
  wait();
  chk('lecteur', false);
  w.apply({ type: 'projector', slot: 'memory', on: true });
  wait();
  chk('lecteur');
  chk('origine');
  w.apply({ type: 'projector', on: false });
  snap('autre');
  wait();
  chk('lecteur');
  toggle(0);
  toggle(1);
  chk('puissance', false);
  chk('ordre', false);
  toggle(1);
  toggle(0);
  toggle(1);
  chk('ordre');
  chk('puissance', false);
  toggle(0);
  chk('puissance');
  actives.add(2);
  verify();
  chk(last, false);
  go([-13, -5.55], [-13, 4.9], [-11, 4.9], [-11, 5.5]);
  use('boot');
  chk('reseau');
  actives.add(3);
  verify();
  chk('plan-duct-vue-hatch-1');
  go([-12, 5.5], [-12, 6.8], [-14, 6.8], [-14, 6], [-14, 3], [-9, 3], [-5, 3], [0, 3]);
  expect(w.player[1]).toBeCloseTo(2);
  go(
    [5, 3],
    [9, 3],
    [14, 3],
    [14, 6],
    [14, 6.8],
    [15, 6.8],
    [15, 1],
    [8, 1],
    [8, 4.15],
    [1, 4.15],
    [1, 2.1],
    [-4, 2.1],
    [-4, 1.5],
  );
  wait();
  if (!w.active(last)) use('clerk');
  chk(last);
  chk('fin');
  go([-4, 2.1], [-0.6, 2.1], [-0.6, 6], [2, 6], [3, 6]);
  let out = 0;
  for (let i = 0; i < 200; i++) {
    wait(1);
    if (w.takeWalkedExit()) out++;
  }
  expect(out).toBe(1);
});

  it('a un plan sans défaut, des tracés valides et tient dans les limites d’un PC modeste', () => {
    expect(checkFloorPlan(floorPlanSchema.parse(niveau3Plan()))).toEqual([]);
    for (const route of level.routes ?? []) expect(routeSchema.safeParse(route).success, route.id).toBe(true);
    expect(handIssues(level)).toEqual([]);
    expect(levelIssues(level)).toEqual([]);
    // Beyond the sixteen lamps the renderer lights at once, the last ones of the level stay dark.
    expect(plannedLights(level.entities).length).toBeLessThanOrEqual(FIXED_LIGHTS);
    const [objects, view, , lamps] = limitLines(analyzeLevel({ room: level }));
    expect(objects!.percent, objects!.text).toBeLessThanOrEqual(100);
    expect(view!.percent, `${view!.text} ${view!.room}`).toBeLessThanOrEqual(100);
    expect(lamps!.percent, lamps!.text).toBeLessThanOrEqual(100);
  });

  it('garde la camisole, ne donne rien à lire avec E, et seuls ZIA et Bleu parlent', () => {
    expect(level.settings?.trainee).toBe(true);
    expect(level.entities.filter(inspectable).map(entity => entity.id)).toEqual([]);
    const who = [...JSON.stringify([level.reactions, level.dialogues, level.entities]).matchAll(/"who":"(\w+)"/g)].map(match => match[1]);
    expect(new Set(who)).toEqual(new Set(['bleu']));
  });

  it('aucun meuble n’en traverse un autre', () => {
    const flat = (entity: Entity) => ['zone', 'decal', 'light', 'door', 'exit'].includes(entity.mechanism?.type ?? '') || entity.structure !== undefined || entity.id.startsWith('plan-') || Math.min(...entity.size) <= 0.015;
    const things = level.entities.filter(entity => entity.solid && !flat(entity) && !/^(tole|bord|grille|capots|suspentes|montants|portique)-/.test(entity.id));
    const crossed = things.flatMap((a, index) => things.slice(index + 1).filter(b =>
      ([0, 1, 2] as const).every(axis => (a.size[axis] + b.size[axis]) / 2 - Math.abs(a.position[axis] - b.position[axis]) > 0.025)).map(b => `${a.id} × ${b.id}`));
    expect(crossed).toEqual([]);
  });

  it('le mot se lit depuis la fenêtre du milieu : rien de solide ne cache ses réglettes', () => {
    const eye: [number, number, number] = [VIEWPOINT.x, VIEWPOINT.floor + 0.22, VIEWPOINT.z];
    const solid = level.entities.filter(entity => entity.solid && entity.mesh?.optics !== false && entity.mechanism?.type !== 'zone');
    const hidden = level.entities.filter(entity => entity.id.startsWith('rail-')).flatMap(strip => solid.filter(entity => {
      const boxes = entity.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }];
      return boxes.some(({ min, max }) => {
        const size = min.map((low, axis) => (max[axis]! - low) * entity.size[axis]!) as [number, number, number];
        const middle = min.map((low, axis) => entity.position[axis]! + ((low + max[axis]!) / 2 - 0.5) * entity.size[axis]!) as [number, number, number];
        return intersectBox(eye, strip.position, middle, size) !== null;
      });
    }).map(entity => `${entity.id} devant ${strip.id}`));
    expect(hidden).toEqual([]);
    expect(CIRCUITS).toHaveLength(4);
  });

  it('les deux disjoncteurs sans la procédure, puis dans le mauvais ordre : Bleu dit quoi faire, rien n’est perdu', () => {
    const world = new World(room);
    world.player[0] = -13; world.player[2] = -4.6;
    settle(world, 8);
    expect(said(world)).toContain('La fiche aussi');
    for (const id of ['q1', 'q0']) {
      drive(world, [[id === 'q0' ? -14 : -12, -5.5]]);
      world.heading = 0;
      expect(world.apply({ type: 'interact', entity: id }), id).toBe(true);
      settle(world, 1.5);
      drive(world, [[-13, -5.3]]);
    }
    settle(world, 2);
    expect(said(world)).toContain('le lecteur n’a pas vu la procédure');
    expect(world.active('puissance')).toBe(false);
  });

  it('à l’ouverture de la capsule, R-01 se relève et ZIA présente la relève', () => {
    const world = new World(level);
    world.apply({ type: 'capsule-start' });
    settle(world, 4);
    expect(world.body.aim[1]).toBeCloseTo(0, 5);
    drive(world, [[0, 11]]);
    settle(world, 9);
    expect(world.body.mode).toBe('tall');
    expect(said(world)).toContain('Suivez la ligne bleue');
  });

  it('la salle de repos est facultative et s’ouvre toute seule', () => {
    const world = new World(room);
    world.player[0] = 11.6; world.player[2] = 1.6;
    settle(world, 1);
    drive(world, [[11.6, -1]]);
    settle(world, 3);
    expect(world.player[2]).toBeLessThan(-0.8);
    expect(said(world)).toContain('Ne touchez pas au réveil');
  });
});
