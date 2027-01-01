import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ARM_CHANNELS, gestureKeySchema, type GestureKey } from '../src/content/animation/gesture';
import { copyArm, dragPose, gestureForm, gestureTemplates, mirrorKey } from '../src/content/animation/gesture-edit';
import { GESTURE_TEST } from './fixtures/maps/complexe-valides-accueil/99-geste-bras';
import { CLERK_AT, CLERK_TEST } from './fixtures/maps/complexe-valides-accueil/99-clerk';
import type { RobotModeId } from '../src/content/robot-modes';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { gesturePose } from '../src/runtime/robot-gesture';
import { bodyOnly, NEUTRAL_MOOD, RobotMood } from '../src/runtime/robot-mood';
import { World } from '../src/runtime/world';
import { directAccueil, drive, settle } from './complexe-kit';

/** docs/202: the arms, the hands and the legs of R-01 in its gestures. */
const pose = (key: Omit<GestureKey, 't'>) => gesturePose({ keys: [{ t: 0, ...key }] }, 0);

test('un geste qui ne touche ni bras ni jambes ne les demande pas ; un autre les donne à toutes ses clés', () => {
  expect(pose({ yaw: 40 })).not.toHaveProperty('arms');
  expect(pose({ yaw: 40 })).not.toHaveProperty('legs');
  const keys = [{ t: 0 }, { t: 1, leftRaise: 90, leftReach: 5, leftHand: 50 }];
  expect(gesturePose({ keys }, 0).arms).toMatchObject({ leftRaise: 0, rightRaise: 0 });
  expect(gesturePose({ keys }, 0)).not.toHaveProperty('legs');
  const half = gesturePose({ keys }, 0.5).arms!;
  expect(half.leftRaise).toBeCloseTo(Math.PI / 4, 9);
  expect(half.leftReach).toBeCloseTo(0.025, 9);
  expect(half.leftHand).toBeCloseTo(0.25, 9);
  expect(gestureKeySchema.safeParse({ t: 0, leftRaise: 200 }).success).toBe(false);
});

test('l’humeur revient du geste sans saut, puis rend les bras', () => {
  const mood = new RobotMood({ idleDelay: null, reduced: false }, 0);
  const keys = [{ t: 0, leftRaise: 90 }, { t: 1, leftRaise: 90, knees: 100 }];
  mood.perform({ id: 'g', seconds: 1, pose: at => gesturePose({ keys }, at) }, 0);
  expect(mood.pose(0.9).arms!.leftRaise).toBeCloseTo(Math.PI / 2, 6);
  // The lamp on: the head follows the aim, the arms still play.
  expect(bodyOnly(mood.pose(0.9)).arms).toBeDefined();
  mood.update({ now: 1.05, edge: false, airborne: false, height: 0, empty: false });
  const leaving = mood.pose(1.1).arms!.leftRaise;
  expect(leaving).toBeGreaterThan(0);
  expect(leaving).toBeLessThan(Math.PI / 2);
  expect(mood.pose(2).arms).toBeUndefined();
});

test('miroir, « Pareil », « Poser » et la forme qui montre le geste', () => {
  expect(mirrorKey({ t: 0, leftRaise: 90, rightWrist: 45, leftFoot: 3 })).toEqual({ t: 0, rightRaise: 90, leftWrist: 45, rightFoot: 3 });
  expect(copyArm({ t: 0, leftRaise: 90, rightRaise: 10, rightHand: 50, yaw: 5 }, 'left')).toEqual({ t: 0, leftRaise: 90, rightRaise: 90, yaw: 5 });
  // Out on either side opens the arm of that side; up raises it.
  expect(dragPose({ t: 0 }, 'rightHand', 100, 100)).toEqual({ t: 0, rightRaise: 60, rightOpen: 40 });
  expect(dragPose({ t: 0 }, 'leftHand', -100, 100)).toEqual({ t: 0, leftRaise: 60, leftOpen: 40 });
  expect(gestureForm({ keys: [{ t: 0, yaw: 10 }] })).toBeUndefined();
  expect(gestureForm({ keys: [{ t: 0, knees: 10 }] })).toBe('tall');
  expect(gestureForm({ keys: [{ t: 0 }, { t: 1, leftFoot: 2, leftRaise: 5 }] })).toBe('humanoid');
  expect(gestureTemplates.filter(item => gestureForm({ keys: [...item.keys] })).map(item => item.id)).toEqual(['coucou', 'victoire', 's-accroupit', 'marche', 'danse', 'reverence', 'hausse-les-epaules', 'montre-devant', 'coup-de-pied']);
});

const FLAT = { left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } };
const HEAD: Record<RobotModeId, number> = { compact: 0, tall: 0, humanoid: 0.52 };
afterEach(() => { vi.restoreAllMocks(); });

async function stage(mode: RobotModeId) {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  let clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  /** One image as the view draws it, `ms` after the last. */
  const image = (mood = NEUTRAL_MOOD, { ms = 33, seconds, out = false }: { ms?: number; seconds?: number; out?: boolean } = {}) => {
    clock += ms;
    robot.setPose(FLAT);
    robot.update([0, 0, 0], 0, 0);
    robot.crouch(0);
    robot.deploy(out || mood.arms !== undefined, mood.arms ? seconds : out ? undefined : seconds);
    robot.mode(mode);
    robot.express(mood);
    robot.pointHead(HEAD[mode], 0, 0, 0);
    robot.walkLegs();
    robot.group.updateMatrixWorld(true);
    return { left: robot.handAt('L')!, right: robot.handAt('R')! };
  };
  image();
  robot.pointHead(HEAD[mode], 0, 0, 0);
  robot.snap();
  return { robot, image };
}

test('dans l’atelier : le bras demandé est posé d’un coup, et lui seul', async () => {
  for (const mode of ['tall', 'humanoid'] as const) {
    const { robot, image } = await stage(mode);
    const still = pose({ leftRaise: 0.0001 });
    const rest = image(still, { seconds: 0 });
    const up = image(pose({ leftRaise: 60 }), { seconds: 0 });
    expect(up.left[1]).toBeGreaterThan(rest.left[1] + 0.05);
    expect(up.right[1]).toBeCloseTo(rest.right[1], 4);
    const open = image(pose({ rightOpen: 60 }), { seconds: 0 });
    expect(open.right[0]).toBeGreaterThan(rest.right[0] + 0.05);
    const long = image(pose({ leftReach: 10 }), { seconds: 0 });
    expect(Math.hypot(...long.left.map((v, i) => v - rest.left[i]!))).toBeGreaterThan(0.05);
    // Back to rest exactly.
    expect(image(still, { seconds: 0 }).left[1]).toBeCloseTo(rest.left[1], 6);
    robot.dispose();
  }
});

test('en jeu : bras rangés, ils sortent pour le geste et se rangent ensuite ; en compact, rien', async () => {
  const { robot, image } = await stage('tall');
  const stowed = image();
  const wave = pose({ rightRaise: 40 });
  let last = stowed;
  for (let i = 0; i < 40; i++) {
    const next = image(wave, { seconds: 0.5 });
    // No jump of the hand from one image to the next.
    expect(Math.hypot(...next.right.map((v, k) => v - last.right[k]!))).toBeLessThan(0.12);
    last = next;
  }
  expect(Math.hypot(...last.right.map((v, k) => v - stowed.right[k]!))).toBeGreaterThan(0.1);
  for (let i = 0; i < 60; i++) last = image();
  expect(last.right[1]).toBeCloseTo(stowed.right[1], 4);
  robot.dispose();
  const folded = await stage('compact');
  const before = folded.image();
  expect(folded.image(wave, { seconds: 0 }).right[1]).toBeCloseTo(before.right[1], 4);
  folded.robot.dispose();
});

test('jambes : les genoux baissent la caisse, un pied se lève seul, sans saut quand la clé change peu', async () => {
  const { robot, image } = await stage('humanoid');
  const hull = robot.group.getObjectByName('CHASSIS')!;
  const [left, right] = ['PIVOT_track_L', 'PIVOT_track_R'].map(name => robot.group.getObjectByName(name)!) as [NonNullable<ReturnType<typeof robot.group.getObjectByName>>, NonNullable<ReturnType<typeof robot.group.getObjectByName>>];
  image();
  const rest = { hull: hull.position.y, left: left.position.y, right: right.position.y };
  image(pose({ knees: 100 }));
  expect(hull.position.y).toBeLessThan(rest.hull - 0.1);
  image(pose({ leftFoot: 6 }));
  expect(left.position.y).toBeCloseTo(rest.left + 0.06, 3);
  expect(right.position.y).toBeCloseTo(rest.right, 3);
  image();
  expect(hull.position.y).toBeCloseTo(rest.hull, 3);
  expect(left.position.y).toBeCloseTo(rest.left, 4);
  // Over the whole travel of a foot, the thigh turns little by little.
  const hip = robot.group.getObjectByName('PIVOT_hip_R')!;
  for (const knees of [0, 50]) for (const rightFoot of [2, 6, 10]) {
    let before: number | undefined;
    for (let rightStep = -8; rightStep <= 10; rightStep += 0.5) {
      image(pose({ knees, rightFoot, rightStep }));
      const turn = hip.rotation.x;
      if (before !== undefined) expect(Math.abs(Math.atan2(Math.sin(turn - before), Math.cos(turn - before))), `${knees} ${rightFoot} ${rightStep}`).toBeLessThan(0.25);
      before = turn;
    }
  }
  robot.dispose();
});

test('joué dans Complexe : CLERK tamponne, R-01 lève les bras', () => {
  const world = new World(directAccueil());
  const made = world.room.animations!.gestures!.find(item => item.id === GESTURE_TEST.gesture)!;
  expect(made.keys.some(key => ARM_CHANNELS.some(id => key[id]))).toBe(true);
  const cues: string[] = [];
  world.placeRobot(0.45, 4.68, 0);
  expect(world.apply({ type: 'interact', entity: CLERK_TEST.form })).toBe(true);
  drive(world, [[CLERK_AT[0], 4.7]]);
  settle(world, 1);
  expect(world.apply({ type: 'interact', entity: CLERK_TEST.clerk })).toBe(true);
  for (let i = 0; i < 180; i++) {
    settle(world, 1 / 30);
    for (const cue of world.animation?.cues ?? []) if (cue.type === 'gesture') cues.push(cue.gesture);
  }
  expect(cues).toEqual([GESTURE_TEST.gesture]);
});
