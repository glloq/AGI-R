import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Box3, Group, Object3D, Vector3, type BufferAttribute, type Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HAUL, haulPull, JACKET_GRIP, jacketFold, tossFlight, TOSS, TUG, tugPull } from '../src/content/jacket';
import { ARM, BIN, camisoleClip, camisoleRoom, DROP_AT, HAUL_AT, LANDED_AT, LEAVE, SCENE, SECONDS, solveArm, SPOT, TAKE_AT, TUG_AT, TURN, TURNTABLE } from '../src/content/maps/camisole';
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
    expect(world.jacketGesture?.hard).toBeUndefined();
    settle(world, HAUL_AT - TUG_AT);
    expect(world.jacketGesture).toMatchObject({ mode: 'tug', hard: true });
    expect(world.straitjacket).toBe(true);
    settle(world, TAKE_AT - HAUL_AT);
    expect(world.jacketGesture).toMatchObject({ mode: 'take', entity: ARM, part: 'outil' });
    expect(world.straitjacket).toBe(false);
    settle(world, DROP_AT - TAKE_AT);
    const bin = camisoleRoom().entities.find(entity => entity.id === BIN)!;
    expect(world.jacketGesture).toMatchObject({ mode: 'drop', into: [bin.position[0], bin.position[2]] });
    // The clip's landing (sounds, the bin's knock) is the drawing's, within an image or two.
    expect(LANDED_AT - DROP_AT).toBeCloseTo(tossFlight(1.33, 0.42).seconds, 1);
    settle(world, SECONDS - DROP_AT);
    expect(world.can('gripper')).toBe(true);
    // Its arms stay stowed: the player's to bring out.
    expect(world.arms).toBe(false);
    expect(world.player[1]).toBeLessThan(0.07);
    expect(apart(world, LEAVE)).toBeLessThan(0.02);
    expect(camisoleRoom().entities.find(entity => entity.id === TURNTABLE)!.solid).toBe(true);
  });

  it('réglage « Sort les bras une fois la camisole retirée » : seulement quand l’auteur le coche', () => {
    const room = camisoleRoom();
    const world = new World({ ...room, settings: { ...room.settings, freedArms: true } });
    expect(world.arms).toBe(false);
    settle(world, 0.2);
    world.player[0] = SPOT[0];
    world.player[2] = SPOT[1];
    settle(world, TAKE_AT + 0.4);
    expect(world.straitjacket).toBe(false);
    expect(world.arms).toBe(true);
  });

  it('le bras ne sort jamais de sa portée et ses articulations ne démarrent pas ensemble', () => {
    expect(() => solveArm({ way: 0, out: 1.2, up: 0.9 })).toThrow(/hors de portée/);
    const starts = camisoleClip.tracks.filter(track => track.type === 'keys' && track.targets.includes(ARM))
      .slice(0, 4).map(track => track.type === 'keys' ? track.keys[1]!.t : 0);
    expect(new Set(starts).size).toBe(4);
  });
});

describe('La camisole tirée, tenue, jetée (SORTIE-4, SORTIE-5)', () => {
  afterEach(() => vi.restoreAllMocks());

  /** The jacket alone on a still chassis, its clock turned by hand. */
  async function alone() {
    const clock = { now: 1000 };
    vi.spyOn(performance, 'now').mockImplementation(() => clock.now);
    const bytes = readFileSync(`public/${BETA_VEST_FILE}`);
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const root = new Group();
    const chassis = new Object3D();
    root.add(chassis);
    const jacket = new RobotJacket((gltf.scene.getObjectByProperty('isMesh', true) as Mesh).geometry, chassis);
    return { clock, root, chassis, jacket, place: () => new Box3().setFromObject(jacket.mesh, true) };
  }

  it('tirée à fond, elle s’étire deux fois plus, cède sans saut, puis reprend sa forme', async () => {
    const { clock, root, jacket, place } = await alone();
    const still = place();
    const tug = { mode: 'tug', key: 'haul', hard: true } as const;
    jacket.play(tug, undefined);
    clock.now += HAUL.take * 1000;
    jacket.play(tug, undefined);
    const stretched = place();
    expect(stretched.max.z - still.max.z).toBeCloseTo(TUG.back * haulPull(HAUL.take), 3);
    expect(haulPull(HAUL.take)).toBeGreaterThan(2);
    // Its front tips stay on R-01's arms.
    expect(stretched.min.z).toBeCloseTo(still.min.z, 3);
    const holder = new Object3D();
    root.add(holder);
    jacket.wear(false);
    const take = { mode: 'take', key: 'take' } as const;
    jacket.play(take, holder);
    expect(place().max.z).toBeCloseTo(stretched.max.z, 3);
    expect(place().min.z).toBeCloseTo(stretched.min.z, 3);
    for (let k = 0; k < 75; k++) { clock.now += 20; jacket.play(take, holder); }
    expect(place().getSize(new Vector3()).distanceTo(still.getSize(new Vector3()))).toBeLessThan(0.01);
    jacket.dispose();
  });

  it('tirée par une pièce, elle la suit exactement même si R-01 bascule ; prise, les secousses de R-01 ne la bougent plus', async () => {
    const { clock, root, chassis, jacket, place } = await alone();
    const holder = new Object3D();
    holder.position.set(0, JACKET_GRIP.y, JACKET_GRIP.z);
    root.add(holder);
    // A point of the back panel goes as the held part does, seen from R-01.
    const position = jacket.mesh.geometry.getAttribute('position');
    let back = 0;
    for (let k = 1; k < position.count; k++) if (position.getZ(k) > position.getZ(back)) back = k;
    const point = () => new Vector3().fromBufferAttribute(position as BufferAttribute, back);
    const rest = point();
    const grip = () => point().sub(rest).add(new Vector3(0, JACKET_GRIP.y, JACKET_GRIP.z)).applyMatrix4(chassis.matrixWorld);
    const tug = { mode: 'tug', key: 'haul', hard: true } as const;
    jacket.play(tug, holder);
    for (let k = 1; k <= 10; k++) {
      clock.now += 100;
      chassis.rotation.x = 0.1 * Math.sin(k);
      holder.position.z = JACKET_GRIP.z + 0.02 * k;
      jacket.play(tug, holder);
      expect(grip().distanceTo(holder.position)).toBeLessThan(0.002);
    }
    jacket.wear(false);
    const take = { mode: 'take', key: 'take' } as const;
    for (let k = 0; k < 100; k++) { clock.now += 20; jacket.play(take, holder); }
    const held = place();
    for (let k = 0; k < 20; k++) {
      clock.now += k % 2 ? 9 : 31;
      chassis.rotation.set(0.2 * Math.sin(k), 0.3 * Math.cos(k), 0);
      jacket.play(take, holder);
      expect(place().min.distanceTo(held.min)).toBeLessThan(0.002);
    }
    jacket.dispose();
  });

  it('repliée hors de R-01, elle ne montre plus son intérieur : plus rien entre les deux manches', async () => {
    const inside = [[0.07, 0.03, -0.198], [-0.07, 0.137, 0.05], [0.07, 0.138, 0.05]] as const;
    for (const [x, y, z] of inside) {
      expect(jacketFold(x, y, z, 0)).toEqual([x, y, z]);
      expect(jacketFold(x, y, z, 1)[0]).toBe(0);
    }
    // The hollow of its back is flat too; what the jaws hold keeps its width.
    expect(jacketFold(0.068, 0.138, 0.183, 1)[2]).toBeCloseTo(jacketFold(0.068, 0.139, 0.222, 1)[2], 6);
    expect(jacketFold(0.139, 0.137, -0.002, 1)[0]).toBe(0.139);
  });

  it('lancée dans une poubelle, elle monte en cloche et finit debout dedans, d’où qu’elle parte', async () => {
    const { clock, root, jacket, place } = await alone();
    const holder = new Object3D();
    root.add(holder);
    jacket.wear(false);
    jacket.play({ mode: 'take', key: 'take' }, holder);
    holder.position.set(0.3, 1, 0.2);
    const drop = { mode: 'drop', key: 'drop', rest: 0.2, into: [2.4, -0.6] } as const;
    jacket.play(drop, undefined);
    // It leaves from where the jaws are now.
    const from = place().getCenter(new Vector3());
    expect(from.y).toBeGreaterThan(1);
    let top = 0;
    for (let k = 0; k < 150 && jacket.busy; k++) { clock.now += 20; jacket.play(drop, undefined); top = Math.max(top, place().getCenter(new Vector3()).y); }
    expect(jacket.busy).toBe(false);
    expect(top).toBeCloseTo(from.y + TOSS.over, 1);
    const box = place(), middle = box.getCenter(new Vector3()), size = box.getSize(new Vector3());
    expect(Math.hypot(middle.x - 2.4, middle.z + 0.6)).toBeLessThan(0.04);
    expect(box.min.y).toBeCloseTo(0.2, 1);
    expect(size.y).toBeGreaterThan(Math.max(size.x, size.z));
    jacket.dispose();
  });

  it('s’étire puis reprend sa forme ; jetée, elle finit à plat à la hauteur voulue', async () => {
    const { clock, root, jacket, place } = await alone();
    const back = () => { jacket.mesh.geometry.computeBoundingBox(); return jacket.mesh.geometry.boundingBox!.max.z; };
    const still = back();
    jacket.play({ mode: 'tug', key: 'tug' }, undefined);
    clock.now += TUG.strain * 1000;
    jacket.play({ mode: 'tug', key: 'tug' }, undefined);
    expect(back() - still).toBeCloseTo(TUG.back * tugPull(TUG.strain), 3);
    clock.now += TUG.seconds * 1000;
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
      clock.now += 20;
      holder.position.y += 0.012;
      holder.position.x += 0.01;
      jacket.play(take, holder);
    }
    expect(place().getCenter(new Vector3()).y).toBeGreaterThan(0.4);
    for (let k = 0; k < 100; k++) {
      clock.now += 20;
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
