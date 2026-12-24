import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { floorPlanSchema } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { newStairPose, stairWalk } from '../src/rendering/robot-stair-walk';
import { SuspensionRig } from '../src/rendering/suspension-rig';
import { NEUTRAL_MOOD } from '../src/runtime/robot-mood';
import { World } from '../src/runtime/world';

// PROTOTYPE « escalier » (preview branch, not for merging): the humanoid walks up human steps.
const RISER = 0.17, TREAD = 0.284, STEPS = 8, FOOT = -1.2;
const FLIGHT = { riser: RISER, tread: TREAD, steps: STEPS };

/** A flight rising towards −Z (the robot's forward) from z = FOOT, then a landing; `human` false: steps of the robot's size. */
function stairRoom(mode: 'humanoid' | 'tall', human = true): unknown {
  const closed = createClosedRoom('escalier', 'Escalier', { width: 8, depth: 12, height: 4 });
  const h = RISER * STEPS, run = TREAD * STEPS;
  return {
    ...closed,
    entities: [
      ...closed.entities,
      { id: 'volee', label: 'Volée', position: [0, h / 2, FOOT - run / 2], size: [1.4, h, run], color: '#8a8f98', solid: false, shape: 'stairs', slope: '-z', ...(human ? { riser: RISER } : {}) },
      { id: 'palier', label: 'Palier', position: [0, h / 2, FOOT - run - 1.1], size: [1.4, h, 2.2], color: '#8a8f98', solid: true },
    ],
    settings: { capabilities: { camera: 'off', projector: 'off', gripper: 'start', boost: 'start' }, robotModes: { allowed: ['tall', 'humanoid'], start: mode } },
  };
}

test('prototype escalier : le pas commence et finit dans la pose de sol plat, et ne pose jamais un pied sous sa marche', () => {
  const pose = newStairPose();
  const stand = TREAD - 0.205 - 0.01;
  // Before the last step's depth ahead of the flight: no gait. Once at the top: the usual stance.
  expect(stairWalk(FLIGHT, stand - TREAD - 0.01, 0, pose)).toBeUndefined();
  const top = stairWalk(FLIGHT, stand + (STEPS - 1) * TREAD + 0.001, RISER * STEPS, pose)!;
  expect([top.hull.lift, top.hull.ahead, ...top.feet.flatMap(foot => [foot.up, foot.ahead, foot.pitch])].every(value => Math.abs(value) < 1e-9)).toBe(true);
  for (let step = 0; step < STEPS; step++) {
    // At the start of a cycle both feet stand together under the hull, flat, on tread `step`.
    const out = stairWalk(FLIGHT, stand + (step - 1) * TREAD + 1e-6, step * RISER, pose)!;
    expect(out.hull.ahead).toBeCloseTo(0, 4);
    expect(out.hull.lift).toBeCloseTo(0, 4);
    for (const foot of out.feet) {
      expect(foot.ahead).toBeCloseTo(0, 4);
      expect(foot.up).toBeCloseTo(0, 4);
      expect(foot.pitch).toBeCloseTo(0, 4);
    }
    // All along the cycle: no foot under the tread it leaves, none over the next one by more than its lift.
    for (let i = 1; i < 60; i++) {
      const height = step * RISER;
      const at = stairWalk(FLIGHT, stand + (step - 1 + i / 60) * TREAD, height, pose)!;
      for (const foot of at.feet) {
        expect(foot.up).toBeGreaterThan(-1e-9);
        expect(foot.up).toBeLessThan(RISER + 0.07);
      }
      expect(at.hull.lift).toBeGreaterThan(-0.021);
      expect(at.hull.lift).toBeLessThan(RISER + 1e-9);
    }
  }
  // A share of the gait: a share of every offset.
  const whole = stairWalk(FLIGHT, 0.3, RISER, newStairPose())!;
  const half = stairWalk(FLIGHT, 0.3, RISER, newStairPose(), 0.5)!;
  expect(half.feet[0].up).toBeCloseTo(whole.feet[0].up / 2, 9);
  expect(half.hull.lift).toBeCloseTo(whole.hull.lift / 2, 9);
  expect(stairWalk(FLIGHT, 0.3, RISER, pose, 0)).toBeUndefined();
});

test('prototype escalier : le monde dit la volée humaine sous l’humanoïde, et rien dans les autres cas', () => {
  const world = new World(stairRoom('humanoid'));
  expect(world.stairsUnder()).toBeUndefined();
  for (let i = 0; i < 60 && world.player[2] > FOOT - 0.5; i++) world.drive(1, 0, 1 / 30, false);
  const flight = world.stairsUnder()!;
  expect(flight.steps).toBe(STEPS);
  expect(flight.riser).toBeCloseTo(RISER, 6);
  expect(flight.tread).toBeCloseTo(TREAD, 6);
  expect(flight.along).toBeCloseTo(FOOT - world.player[2], 6);
  expect(flight.height).toBeCloseTo(world.player[1], 6);
  expect(flight.facing).toBeCloseTo(1, 6);
  // The tall tank stays at the foot of human steps: no flight under it.
  const tall = new World(stairRoom('tall'));
  for (let i = 0; i < 90; i++) tall.drive(1, 0, 1 / 30, false);
  expect(tall.stairsUnder()).toBeUndefined();
  // Steps of the robot's own size (6 cm at most) are driven up as before.
  const low = new World(stairRoom('humanoid', false));
  for (let i = 0; i < 60; i++) low.drive(1, 0, 1 / 30, false);
  expect(low.player[1]).toBeGreaterThan(0.05);
  expect(low.stairsUnder()).toBeUndefined();
});

test('prototype escalier : en jeu, genoux attachés et chenilles sur les marches à la montée comme à la descente, puis la pose habituelle', async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  const inner = robot as unknown as { tracks: { position: { y: number; z: number }; rotation: { x: number } }[]; hips: { rotation: { x: number } }[]; walkMiss: number };
  const world = new World(stairRoom('humanoid'));
  const suspension = new SuspensionRig();
  const real = performance.now.bind(performance);
  let clock = 1000;
  performance.now = () => clock;
  try {
    robot.restless(false);
    robot.mode('humanoid');
    robot.snap();
    const flightPose = { riser: 0, tread: 0, steps: 0 };
    // One image, in the order of the view.
    const image = (throttle: number) => {
      world.drive(throttle, 0, 1 / 30, false);
      clock += 1000 / 30;
      const pose = suspension.update(world, clock);
      const flight = world.stairsUnder();
      let walks = false;
      if (flight) {
        Object.assign(flightPose, { riser: flight.riser, tread: flight.tread, steps: flight.steps });
        walks = robot.climb(flightPose, flight.along, flight.height, flight.facing > 0.94 ? 1 : 0);
      } else robot.climb(undefined);
      robot.setPose(pose);
      robot.update(world.player, world.heading, world.motion.spin);
      robot.crouch(0);
      robot.holdObject(false);
      robot.deploy(false);
      robot.express(NEUTRAL_MOOD);
      robot.mode(world.body.mode);
      robot.pointHead(world.body.head, 0, 0, 0);
      robot.walkLegs();
      return walks;
    };
    for (let i = 0; i < 10; i++) image(0);
    const restTrack = inner.tracks.map(track => track.position.y);
    let walked = 0, planted = 0;
    const check = (throttle: number) => {
      if (!image(throttle)) {
        // Off the flight both legs are one again.
        expect(inner.hips[0]!.rotation.x).toBeCloseTo(inner.hips[1]!.rotation.x, 9);
        return false;
      }
      walked++;
      expect(inner.walkMiss).toBeLessThan(1e-4);
      for (const [index, track] of inner.tracks.entries()) {
        if (Math.abs(track.rotation.x) > 1e-6) continue;
        // A track that lies flat stands on a tread: a whole number of risers above the floor.
        const top = world.player[1] + track.position.y - restTrack[index]!;
        expect(Math.abs(top / RISER - Math.round(top / RISER)) * RISER).toBeLessThan(1e-3);
        planted++;
      }
      return true;
    };
    // Up to the landing, a pause, then back down backwards.
    for (let i = 0; i < 30 * 12 && world.player[2] > FOOT - TREAD * STEPS - 0.7; i++) check(1);
    expect(world.player[1]).toBeCloseTo(RISER * STEPS, 3);
    const up = walked;
    expect(up).toBeGreaterThan(60);
    for (let i = 0; i < 45; i++) check(0);
    for (let i = 0; i < 30 * 12 && world.player[2] < -0.4; i++) {
      const walks = check(-1);
      // As long as the game holds it between the landing and the floor (the fall off the first step
      // too), its feet are where the gait puts them: on the floor before the game has dropped it there.
      if (world.player[1] > 1e-3 && world.player[1] < RISER * STEPS - 1e-3) expect(walks).toBe(true);
    }
    expect(walked - up).toBeGreaterThan(30);
    expect(planted).toBeGreaterThan(walked);
    for (let i = 0; i < 60; i++) check(0);
    expect(world.player[1]).toBeCloseTo(0, 3);
    for (const [index, track] of inner.tracks.entries()) expect(track.position.y).toBeCloseTo(restTrack[index]!, 6);
  } finally {
    performance.now = real;
    robot.dispose();
  }
}, 120000);

test('prototype escalier : un escalier humain du plan, sur tout un étage, se monte en marchant sans que les genoux se détachent', async () => {
  // The plan of tests/floor-plan-storeys.test.ts: two storeys, human stairs rising +x from the west of a room 10 m wide.
  const ground = floorPlanSchema.parse(singleRoomPlan(6, 5));
  const room = ground.rooms[0]!;
  const plan = floorPlanSchema.parse({
    ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [{ ...room, width: 10 }, { ...room, width: 10, id: 'haut', label: 'Bureau du haut', storey: 1 }],
    stairs: [{ id: 'esc', x: room.x + 1, z: room.z + 1, direction: '+x', steps: 'human' }],
  });
  expect(checkFloorPlan(plan)).toEqual([]);
  const made = floorPlanRoom(plan, 'esc', 'Escalier');
  const world = new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: ['tall', 'humanoid'], start: 'humanoid' } } }));
  const upstairs = storeyElevation(plan, 1);
  world.player[0] = room.x + 0.4;
  world.player[2] = room.z + 1;
  (world as unknown as { heading: number }).heading = -Math.PI / 2;
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  const suspension = new SuspensionRig();
  const real = performance.now.bind(performance);
  let clock = 1000;
  performance.now = () => clock;
  try {
    robot.restless(false);
    robot.mode('humanoid');
    robot.snap();
    const flightPose = { riser: 0, tread: 0, steps: 0 };
    let walked = 0, steps = 0, worst = 0;
    for (let i = 0; i < 30 * 30 && world.player[1] < upstairs - 0.01; i++) {
      world.drive(1, 0, 1 / 30, false);
      clock += 1000 / 30;
      const pose = suspension.update(world, clock);
      const flight = world.stairsUnder();
      if (flight) {
        expect(flight.facing).toBeCloseTo(1, 6);
        expect(flight.riser).toBeLessThanOrEqual(0.17 + 1e-9);
        steps = flight.steps;
        Object.assign(flightPose, { riser: flight.riser, tread: flight.tread, steps: flight.steps });
        if (robot.climb(flightPose, flight.along, flight.height, 1)) walked++;
      } else robot.climb(undefined);
      robot.setPose(pose);
      robot.update(world.player, world.heading, world.motion.spin);
      robot.crouch(0);
      robot.holdObject(false);
      robot.deploy(false);
      robot.express(NEUTRAL_MOOD);
      robot.mode(world.body.mode);
      robot.pointHead(world.body.head, 0, 0, 0);
      robot.walkLegs();
      if (flight) worst = Math.max(worst, robot.walkMiss);
    }
    expect(world.player[1]).toBeCloseTo(upstairs, 2);
    // A whole storey: as many steps as 17 cm allow.
    expect(steps).toBe(Math.ceil(upstairs / 0.17 - 1e-6));
    expect(walked).toBeGreaterThan(steps * 5);
    expect(worst).toBeLessThan(1e-4);
  } finally {
    performance.now = real;
    robot.dispose();
  }
}, 120000);

test('prototype escalier : sur une volée humaine l’humanoïde ne dépasse pas 0,40 m/s, dans les deux sens et turbo compris ; ailleurs sa vitesse ne change pas', () => {
  const h = RISER * STEPS, run = TREAD * STEPS, PACE = 0.4;
  const top = { spawn: [0, h, FOOT - run - 1.2] };
  // The speeds while the centre is over the steps, past the two treads where it brakes.
  const ride = (room: unknown, throttle: number, boost = false) => {
    const world = new World(room as never);
    const seen = { wheel: 0, real: 0, slow: Infinity, images: 0, world };
    for (let i = 0; i < 30 * 14; i++) {
      world.drive(throttle, 0, 1 / 30, boost);
      const z = world.player[2];
      if (z > FOOT - 2 * TREAD || z < FOOT - run + 2 * TREAD) continue;
      seen.images++;
      seen.wheel = Math.max(seen.wheel, Math.abs(world.motion.wheel));
      seen.slow = Math.min(seen.slow, Math.abs(world.motion.wheel));
      seen.real = Math.max(seen.real, Math.abs(world.motion.forward));
    }
    return seen;
  };
  const human = stairRoom('humanoid') as object;
  // Up, facing the flight: the pace, held; the boost does not pass it; half the throttle stays under it.
  const up = ride(human, 1);
  expect(up.images).toBeGreaterThan(60);
  expect(up.wheel).toBeLessThan(PACE + 1e-9);
  expect(up.slow).toBeGreaterThan(PACE - 1e-6);
  expect(up.world.player[1]).toBeCloseTo(h, 3);
  expect(ride(human, 1, true).wheel).toBeLessThan(PACE + 1e-9);
  const half = ride(human, 0.5);
  expect(half.wheel).toBeLessThan(PACE - 0.02);
  expect(half.wheel).toBeGreaterThan(0.2);
  // Down, backwards then facing the floor: the same pace, in the fall from a tread to the next too.
  for (const [heading, throttle] of [[0, -1], [180, 1]] as const) {
    const down = ride({ ...human, ...top, spawnHeading: heading }, throttle);
    expect(down.images).toBeGreaterThan(60);
    expect(down.wheel).toBeLessThan(PACE + 1e-9);
    expect(down.real).toBeLessThan(PACE + 0.01);
    expect(down.world.player[1]).toBeCloseTo(0, 3);
  }
  // Steps of the robot's size are climbed as before, and flat ground is run as before.
  expect(ride(stairRoom('humanoid', false), 1).wheel).toBeGreaterThan(0.6);
  const flat = new World({ ...human, spawn: [3, 0, 2] } as never);
  let fastest = 0;
  for (let i = 0; i < 90; i++) {
    flat.drive(1, 0, 1 / 30, false);
    fastest = Math.max(fastest, Math.abs(flat.motion.forward));
  }
  expect(fastest).toBeCloseTo(1.3, 3);
});
