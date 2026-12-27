import * as T from 'three';
import { AnimationBinder, type AnimatedItem } from '../src/rendering/animation/binder';
import { RoomLights } from '../src/rendering/room-lights';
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

import { firstPhotoSurface, robotSight } from '../src/runtime/photo-sight';
import { it, expect } from 'vitest';
import { checkFloorPlan } from '../src/content/floor-plan';
import { niveau3Room } from '../src/content/maps/niveau-3';
import { World } from '../src/runtime/world';
it('hangar V13 : alimentation, habilitation T, mémoire H03, disjoncteurs, serveurs et sortie unique', () => {
  const room = niveau3Room();
  expect(checkFloorPlan(room.floorPlan!)).toEqual([]);
  expect(room.floorPlan!.ducts.map((d) => d.id)).toEqual(['t', 'vue', 'fin']);
  const w = new World(room);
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
