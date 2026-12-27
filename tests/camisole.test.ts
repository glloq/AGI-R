import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Box3, Group, Object3D, Vector3, type Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { JACKET_GRIP, TUG, tugPull } from '../src/content/jacket';
import { ARM, camisoleClip, camisoleRoom, DROP_AT, LEAVE, SCENE, SECONDS, solveArm, SPOT, TAKE_AT, TUG_AT, TURN, TURNTABLE } from '../src/content/maps/camisole';
import { BETA_VEST_FILE } from '../src/rendering/robot-beta';
import { RobotJacket } from '../src/rendering/robot-jacket';
import { World } from '../src/runtime/world';
import { settle } from './complexe-kit';

const apart = (world: World, heading: number) => {
  const left = world.heading - heading * Math.PI / 180;
  return Math.abs(Math.atan2(Math.sin(left), Math.cos(left)));
};

describe('Retrait de la camisole, la carte (SORTIE-4)', () => {
  it('jouée : calé au milieu, levé et tourné, 1er essai raté, 2e réussi, jetée, bras sortis', () => {
    const world = new World(camisoleRoom());
    expect(world.straitjacket).toBe(true);
    // Not quite in the middle when the zone sees it: the chocks bring it there.
    world.player[0] = SPOT[0] + 0.02;
    world.player[2] = SPOT[1] + 0.12;
    settle(world, 0.2);
    expect(world.animation!.status(SCENE)).toBe('playing');
    settle(world, 0.8);
    expect(Math.hypot(world.player[0] - SPOT[0], world.player[2] - SPOT[1])).toBeLessThan(0.005);
    settle(world, 3.4);
    expect(apart(world, TURN)).toBeLessThan(0.02);
    expect(world.player[1]).toBeGreaterThan(0.15);
    settle(world, TUG_AT - 4.4 + 0.1);
    expect(world.jacketGesture?.mode).toBe('tug');
    expect(world.straitjacket).toBe(true);
    settle(world, TAKE_AT - TUG_AT);
    expect(world.jacketGesture).toMatchObject({ mode: 'take', entity: ARM, part: 'outil' });
    expect(world.straitjacket).toBe(false);
    settle(world, DROP_AT - TAKE_AT);
    expect(world.jacketGesture?.mode).toBe('drop');
    settle(world, SECONDS - DROP_AT);
    expect(world.can('gripper')).toBe(true);
    expect(world.player[1]).toBeLessThan(0.07);
    expect(apart(world, LEAVE)).toBeLessThan(0.02);
    expect(camisoleRoom().entities.find(entity => entity.id === TURNTABLE)!.solid).toBe(true);
  });

  it('le bras ne sort jamais de sa portée et ses articulations ne démarrent pas ensemble', () => {
    expect(() => solveArm({ way: 0, out: 1.2, up: 0.9 })).toThrow(/hors de portée/);
    const starts = camisoleClip.tracks.filter(track => track.type === 'keys' && track.targets.includes(ARM))
      .slice(0, 4).map(track => track.type === 'keys' ? track.keys[1]!.t : 0);
    expect(new Set(starts).size).toBe(4);
  });
});

describe('La camisole tirée, tenue, jetée (SORTIE-4)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('s’étire puis reprend sa forme ; jetée, elle finit à plat à la hauteur voulue', async () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const bytes = readFileSync(`public/${BETA_VEST_FILE}`);
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const root = new Group();
    const chassis = new Object3D();
    root.add(chassis);
    const jacket = new RobotJacket((gltf.scene.getObjectByProperty('isMesh', true) as Mesh).geometry, chassis);
    const back = () => { jacket.mesh.geometry.computeBoundingBox(); return jacket.mesh.geometry.boundingBox!.max.z; };
    const still = back();
    jacket.play({ mode: 'tug', key: 'tug' }, undefined);
    now += TUG.strain * 1000;
    jacket.play({ mode: 'tug', key: 'tug' }, undefined);
    expect(back() - still).toBeCloseTo(TUG.back * tugPull(TUG.strain), 3);
    now += TUG.seconds * 1000;
    jacket.play({ mode: 'tug', key: 'tug' }, undefined);
    expect(back()).toBeCloseTo(still, 6);
    // Taken by a holder that goes up and aside, then let go.
    const holder = new Object3D();
    root.add(holder);
    holder.position.set(0, JACKET_GRIP.y, JACKET_GRIP.z);
    jacket.wear(false);
    const take = { mode: 'take', key: 'take' } as const;
    jacket.play(take, holder);
    for (let k = 0; k < 50; k++) {
      now += 20;
      holder.position.y += 0.012;
      holder.position.x += 0.01;
      jacket.play(take, holder);
    }
    const place = () => new Box3().setFromObject(jacket.mesh, true);
    expect(place().getCenter(new Vector3()).y).toBeGreaterThan(0.4);
    for (let k = 0; k < 100; k++) {
      now += 20;
      jacket.play({ mode: 'drop', key: 'drop', rest: 0.3 }, undefined);
    }
    expect(jacket.busy).toBe(false);
    expect(jacket.visible).toBe(true);
    const box = place();
    expect(box.min.y).toBeCloseTo(0.3, 1);
    // Flat: no higher than the jacket is thick.
    expect(box.max.y - box.min.y).toBeLessThan(0.17);
    jacket.dispose();
  });
});
