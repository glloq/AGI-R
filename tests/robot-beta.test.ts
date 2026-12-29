import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Box3, DoubleSide, FrontSide, Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BETA_ROBOT_BUDGET, BETA_ROBOT_FILE, BetaRobot, fingerContact } from '../src/rendering/robot-beta';
import { GRIP_SECONDS } from '../src/rendering/robot-grip';
import { robotDimensions } from '../src/runtime/robot';
import { HEAD, HUMANOID_LIFT, RAISED_AIM, ROBOT_MODES } from '../src/runtime/robot-body';

async function load() {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  expect(bytes.byteLength).toBeLessThanOrEqual(100 * 1024);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  return { robot: new BetaRobot(gltf.scene), scene: gltf.scene };
}

const settle = (robot: BetaRobot) => {
  robot.snap();
  robot.group.updateMatrixWorld(true);
};
/** The knee seen from the left thigh and from the shin's cross bar (RIG-6), in the world. */
const kneeGap = (robot: BetaRobot) => {
  const { thigh, shin } = robot.kneePoints();
  return { y: thigh.y - shin.y, z: thigh.z - shin.z, knee: thigh };
};
const eye = (robot: BetaRobot) => robot.group.getObjectByName('EMPTY_eye')!.getWorldPosition(new Vector3());

test('R-01 bêta : dans son budget, au sol, dans le gabarit de la collision, la tête vers −Z', async () => {
  const { robot } = await load();
  expect(robot.triangles).toBeLessThanOrEqual(BETA_ROBOT_BUDGET);
  robot.mode('compact');
  settle(robot);
  const bounds = new Box3().setFromObject(robot.group);
  expect(bounds.min.y).toBeGreaterThan(-0.01);
  expect(bounds.max.x - bounds.min.x).toBeLessThanOrEqual(2 * robotDimensions.radius + 0.02);
  expect(bounds.max.z - bounds.min.z).toBeLessThanOrEqual(0.47);
  // Compact: the head folded in front, the eyes ahead of the centre and low.
  const folded = eye(robot);
  expect(folded.z).toBeLessThan(-0.1);
  expect(folded.y).toBeLessThan(0.28);
  robot.dispose();
});

test('R-01 bêta : le tank haut lève le cou (yeux à 34 cm), l’humanoïde se dresse (76 cm), H/B montent la tête', async () => {
  const { robot } = await load();
  robot.mode('tall');
  robot.pointHead(0, 0, 0);
  settle(robot);
  expect(eye(robot).y).toBeCloseTo(robotDimensions.eyeHeight, 2);
  robot.pointHead(0.1, 0, 0);
  robot.group.updateMatrixWorld(true);
  expect(eye(robot).y).toBeCloseTo(robotDimensions.eyeHeight + 0.1, 2);
  // V/N turn the head: the eye leaves the axis of the robot.
  robot.pointHead(0, Math.PI / 4, 0);
  robot.group.updateMatrixWorld(true);
  expect(Math.abs(eye(robot).x)).toBeGreaterThan(0.005);
  robot.pointHead(0, 0, 0);
  robot.mode('humanoid');
  settle(robot);
  // setPose places the body on its legs (the view calls it at each image).
  robot.setPose({ left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } });
  robot.group.updateMatrixWorld(true);
  expect(eye(robot).y).toBeCloseTo(robotDimensions.eyeHeight + HUMANOID_LIFT, 1);
  // greg (2026-12-15): the hull above the feet leaning back a little (nearly upright since 2026-12-22), the head level, the
  // knees bent (~165°, forward of the hips) on the tops of the sleeves, the feet still on the tracks.
  const hull = robot.group.getObjectByName('CHASSIS')!;
  expect(hull.rotation.x).toBeGreaterThan(Math.PI / 2 + 0.01);
  expect(hull.rotation.x).toBeLessThan(Math.PI / 2 + 0.15);
  expect(Math.abs(eye(robot).z)).toBeLessThan(0.13);
  const gap = kneeGap(robot);
  expect(Math.abs(gap.y)).toBeLessThan(0.005);
  expect(Math.abs(gap.z)).toBeLessThan(0.005);
  const hip = robot.group.getObjectByName('PIVOT_hip_L')!.getWorldPosition(new Vector3());
  const bend = Math.atan2(hip.z - gap.knee.z, hip.y - gap.knee.y);
  expect(bend).toBeGreaterThan(0.25);
  expect(bend).toBeLessThan(0.5);
  // RIG-14 (greg 2026-12-22): the hips right above the ankles, the neck's cylinder leaning forward a little.
  const ankleAt = robot.group.getObjectByName('SLIDE_shins')!.getWorldPosition(new Vector3());
  expect(Math.abs(hip.z - ankleAt.z)).toBeLessThan(0.004);
  const lifted = robot.group.getObjectByName('PIVOT_neck_lift')!.rotation.x + hull.rotation.x - Math.PI / 2;
  expect(lifted).toBeGreaterThan(-0.2);
  expect(lifted).toBeLessThan(-0.05);
  const thighs = new Box3().setFromObject(robot.group.getObjectByName('PIVOT_hip_L_mesh')!);
  const shins = new Box3().setFromObject(robot.group.getObjectByName('SLIDE_shins_mesh')!);
  expect(thighs.max.y - thighs.min.y).toBeGreaterThan(thighs.max.z - thighs.min.z);
  const foot = new Box3().setFromObject(robot.group.getObjectByName('PIVOT_track_L_mesh')!);
  expect(foot.min.y).toBeGreaterThan(-0.01);
  expect(shins.min.y).toBeGreaterThan(foot.min.y);
  robot.dispose();
});

test('R-01 bêta : changer de mode se fait en douceur, les yeux se ferment, les crampons tournent', async () => {
  const { robot } = await load();
  robot.mode('compact');
  settle(robot);
  robot.mode('tall');
  expect(robot.moving).toBe(true);
  const eyes = robot.group.getObjectByName('PIVOT_head_pitch_glow')!;
  robot.closeEyes(1);
  expect(eyes.scale.y).toBeLessThan(0.2);
  robot.closeEyes(0);
  expect(eyes.scale.y).toBe(1);
  robot.update([0, 0, 0], 0);
  robot.update([0, 0, -0.01], 0);
  expect(robot.beltPhases[0]).toBeCloseTo(0.01, 5);
  expect(robot.outline().length).toBeGreaterThan(0);
  // greg (2026-12-14): the head turns (±90°, the aim's limit) with its piston rod; none in compact.
  robot.mode('tall');
  robot.pointHead(0, Math.PI / 2, 0);
  expect(robot.group.getObjectByName('PIVOT_head_yaw')!.rotation.y).toBeCloseTo(Math.PI / 2, 5);
  expect(robot.group.getObjectByName('SLIDE_neck_mesh')!.rotation.z).toBeCloseTo(-Math.PI / 2, 5);
  robot.mode('compact');
  robot.pointHead(HEAD.min, 0.3, 0);
  robot.snap();
  expect(robot.group.getObjectByName('PIVOT_head_yaw')!.rotation.y).toBe(0);
  // Compact: the piston stays in (H/B do nothing there), an author's gesture still slides it out.
  const piston = robot.group.getObjectByName('SLIDE_neck')!;
  const home = piston.position.z;
  robot.pointHead(HEAD.min + 0.05, 0, 0);
  expect(piston.position.z).toBeCloseTo(home - 0.05, 5);
  // A humanoid jump charges in the legs: the shins slide in.
  robot.mode('humanoid');
  robot.snap();
  const shins = robot.group.getObjectByName('SLIDE_shins')!;
  const standing = robot.shinSlide;
  const lean = shins.rotation.x;
  robot.setPose({ left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } });
  const hull = robot.group.getObjectByName('CHASSIS')!;
  const before = hull.position.clone();
  const tilt = hull.rotation.x;
  robot.crouch(0.5);
  // greg (2026-12-15): the knees bend, the hull comes straight down (not forward) leaning forward
  // a little, the knees stay on the shins.
  expect(robot.shinSlide).toBeLessThan(standing);
  expect(shins.rotation.x).toBeLessThan(lean);
  expect(hull.position.y).toBeLessThan(before.y - 0.05);
  expect(hull.position.z).toBeCloseTo(before.z, 4);
  expect(hull.rotation.x).toBeLessThan(tilt - 0.1);
  expect(Math.abs(kneeGap(robot).y)).toBeLessThan(0.02);
  expect(Math.abs(kneeGap(robot).z)).toBeLessThan(0.02);
  robot.snap();
  robot.setPose({ left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } });
  expect(robot.shinSlide).toBeCloseTo(standing, 6);
  // Bounces of the suspension slide the shins, the knees stay on them.
  robot.setPose({ left: { lift: 0.01, pitch: 0 }, right: { lift: 0.01, pitch: 0.05 }, chassis: { lift: 0.02, roll: 0.05, pitch: 0.05 } });
  expect(Math.abs(kneeGap(robot).y)).toBeLessThan(0.006);
  expect(Math.abs(kneeGap(robot).z)).toBeLessThan(0.006);
  // The sleeve of each telescopic shin rises with the knee and still covers the rod from the foot.
  robot.setPose({ left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } });
  robot.group.updateMatrixWorld(true);
  const sleeve = new Box3().setFromObject(robot.group.getObjectByName('SLIDE_shins_mesh')!);
  expect(Math.abs(kneeGap(robot).y)).toBeLessThan(0.005);
  const track = new Box3().setFromObject(robot.group.getObjectByName('PIVOT_track_L_mesh')!);
  expect(sleeve.min.y).toBeLessThan(track.max.y);
  robot.dispose();
});

test('R-01 bêta : du tank à l’humanoïde, les chenilles ne bougent pas et les genoux restent sur les fourreaux', async () => {
  const { robot } = await load();
  const internals = robot as unknown as { pose: { stand: number }; legs(stand: number): void; applyMode(): void };
  const flat = { left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } };
  const track = () => new Box3().setFromObject(robot.group.getObjectByName('PIVOT_track_L_mesh')!);
  robot.mode('tall');
  settle(robot);
  robot.setPose(flat);
  const tank = kneeGap(robot);
  const base = track();
  let lastKnee = -Infinity;
  for (const stand of [0.25, 0.5, 0.75, 1]) {
    internals.pose.stand = stand;
    internals.legs(stand);
    internals.applyMode();
    robot.setPose(flat);
    const gap = kneeGap(robot);
    // The tank's own offset fades out; past it the knee sits on the sleeve, which covers the rod.
    expect(Math.abs(gap.y - (1 - stand) * tank.y)).toBeLessThan(0.006);
    expect(Math.abs(gap.z - (1 - stand) * tank.z)).toBeLessThan(0.006);
    expect(gap.knee.y).toBeGreaterThan(lastKnee - 0.02);
    lastKnee = gap.knee.y;
    const now = track();
    expect(now.min.y).toBeCloseTo(base.min.y, 4);
    expect(now.min.z).toBeCloseTo(base.min.z, 4);
  }
  robot.dispose();
});

test('R-01 bêta (lot ROBOT) : LED de surchauffe derrière la tête, vérin qui descend en chargeant le saut du tank levé', async () => {
  const { robot } = await load();
  // Made at the first overheat only (the robot draws no object more until then).
  expect(robot.group.getObjectByName('overheat-led')).toBeUndefined();
  robot.warn(true);
  const led = robot.group.getObjectByName('overheat-led')!;
  expect(led.visible).toBe(true);
  robot.mode('tall');
  robot.pointHead(0, 0, 0);
  settle(robot);
  // Behind the head: the LED is further back (+Z) than the eye.
  expect(led.getWorldPosition(new Vector3()).z).toBeGreaterThan(eye(robot).z);
  const standing = eye(robot).y;
  robot.crouch(0.4);
  robot.group.updateMatrixWorld(true);
  const half = eye(robot).y;
  robot.snap();
  robot.crouch(1.2);
  robot.group.updateMatrixWorld(true);
  const down = eye(robot).y;
  expect(half).toBeLessThan(standing);
  expect(down).toBeLessThan(half);
  expect(standing - down).toBeGreaterThan(0.05);
  robot.dispose();
});

test('RIG-1 : quoi que fasse la caisse, le genou reste sur le tibia et le tibia dans sa course', async () => {
  const { robot } = await load();
  const internals = robot as unknown as { upperTop: Vector3 };
  for (const mode of ['compact', 'tall', 'humanoid'] as const) {
    robot.mode(mode);
    robot.pointHead(mode === 'humanoid' ? 0.52 : 0, 0, 0);
    settle(robot);
    // Bounces, a hard landing, the hull left high above the tracks, one track on a step.
    for (const [lift, left, right, pitch] of [[0, 0, 0, 0], [0.3, -0.05, -0.05, 0], [-0.1, 0, 0, 0.1], [0.05, 0.04, -0.03, -0.1], [0.6, 0, 0, 0]] as const) {
      robot.setPose({ left: { lift: left, pitch: 0 }, right: { lift: right, pitch: 0 }, chassis: { lift, roll: 0.05, pitch } });
      robot.group.updateMatrixWorld(true);
      const gap = kneeGap(robot);
      expect(Math.hypot(gap.y, gap.z), `${mode} ${lift}`).toBeLessThan(0.003);
      expect(robot.shinSlide).toBeGreaterThanOrEqual(0);
      expect(robot.shinSlide).toBeLessThanOrEqual(0.12 + 1e-9);
      // The top of the shins stays under the head (standing, under the hips too).
      const top = (robot.group.getObjectByName('SLIDE_shins') as Mesh).localToWorld(internals.upperTop.clone().setY(internals.upperTop.y + robot.shinSlide));
      const hip = robot.group.getObjectByName('PIVOT_hip_L')!.getWorldPosition(new Vector3());
      if (mode === 'humanoid') expect(top.y).toBeLessThan(hip.y + 0.01);
      if (mode !== 'compact') expect(top.y).toBeLessThan(eye(robot).y);
    }
  }
  robot.dispose();
});

test('RIG-2/6 : la caisse recule à l’accélération (depuis les pieds), plonge au freinage, penche dans les virages, puis se pose ; les jambes suivent', async () => {
  const { robot } = await load();
  const flat = { left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } };
  const hull = robot.group.getObjectByName('CHASSIS')!;
  const realNow = performance.now;
  let clock = 1000;
  performance.now = () => clock;
  let z = 0, heading = 0, speed = 0;
  try {
    for (const mode of ['tall', 'humanoid'] as const) {
      robot.mode(mode);
      settle(robot);
      const step = (accel: number, turn = 0) => {
        clock += 50;
        speed = Math.max(0, Math.min(1.3, speed + accel * 0.05));
        heading += turn * 0.05;
        z -= speed * 0.05;
        robot.setPose(flat);
        robot.update([0, 0, z], heading);
        robot.group.updateMatrixWorld(true);
      };
      for (let i = 0; i < 10; i++) step(0);
      const rest = hull.rotation.x;
      // RIG-6: the sway starts from the feet: the shins lean with the hull, the knees hardly bend.
      const shins = robot.group.getObjectByName('SLIDE_shins_mesh')!.parent!;
      const hip = robot.group.getObjectByName('PIVOT_hip_L')!;
      const kneeAngle = () => hull.rotation.x + hip.rotation.x - shins.rotation.x;
      const restShin = shins.rotation.x, restKnee = kneeAngle();
      const trackHeights = () => ['PIVOT_track_L', 'PIVOT_track_R'].map(name => robot.group.getObjectByName(name)!.position.y);
      const flatTracks = trackHeights();
      // The lowest point of a foot (0 left, 1 right): where it meets its track.
      const footLow = (side: number) => {
        const mesh = robot.group.getObjectByName('SLIDE_shins_mesh') as Mesh;
        const position = mesh.geometry.getAttribute('position');
        let low = Infinity;
        for (let i = 0; i < position.count; i++) {
          if ((position.getX(i) < 0) !== (side === 0)) continue;
          low = Math.min(low, robot.group.worldToLocal(mesh.localToWorld(new Vector3().fromBufferAttribute(position, i))).y);
        }
        return low;
      };
      const restFeet = [0, 1].map(side => footLow(side) - flatTracks[side]!);
      let back = 0, forward = 0, roll = 0, shinBack = 0, kneeMoved = 0;
      for (let i = 0; i < 5; i++) {
        step(6);
        back = Math.max(back, hull.rotation.x - rest);
        shinBack = Math.max(shinBack, shins.rotation.x - restShin);
        kneeMoved = Math.max(kneeMoved, Math.abs(kneeAngle() - restKnee));
      }
      expect(shinBack, mode).toBeGreaterThan(back * 0.7);
      expect(kneeMoved, mode).toBeLessThan(back * 0.3);
      for (let i = 0; i < 10; i++) step(0, 1.5);
      roll = hull.rotation.z + robot.group.getObjectByName('BODY_ankles')!.rotation.z;
      // RIG-7: cruising, it leans where it goes: forwards, gently in the tall tank, more standing.
      const cruise = hull.rotation.x - rest;
      expect(cruise, mode).toBeLessThan(mode === 'humanoid' ? -0.05 : -0.02);
      // RIG-8: on its legs, the roll turns the body above the ankles (hull and legs together): the
      // thigh and the shins lean alike, the feet stay on their tracks.
      const thighSide = new Vector3(1, 0, 0).applyQuaternion(hip.getWorldQuaternion(new Quaternion()));
      const shinSide = new Vector3(1, 0, 0).applyQuaternion(shins.getWorldQuaternion(new Quaternion()));
      expect(thighSide.distanceTo(shinSide), mode).toBeLessThan(0.01);
      expect(Math.abs(thighSide.y), mode).toBeGreaterThan(0.5 * Math.abs(Math.sin(roll)));
      const tracks = ['PIVOT_track_L', 'PIVOT_track_R'].map(name => robot.group.getObjectByName(name)!.position.y);
      // RIG-13 (greg 2026-12-22): turning left, the outer (right) track carries and stays down, the inner one rises.
      expect(tracks[1], `${mode}: the outer track stays down`).toBeCloseTo(flatTracks[1]!, 5);
      expect(tracks[0]! - tracks[1]!, `${mode}: the inner track rises`).toBeGreaterThan(mode === 'humanoid' ? 0.005 : 0.002);
      // Each foot stays on its track: as high above it as at rest.
      for (const side of [0, 1]) expect(footLow(side) - tracks[side]!, `${mode}: foot ${side}`).toBeCloseTo(restFeet[side]!, 2);
      for (let i = 0; i < 5; i++) { step(-8); forward = Math.min(forward, hull.rotation.x - rest); }
      expect(back, mode).toBeGreaterThan(0.04);
      expect(forward, mode).toBeLessThan(-0.04);
      // Turning left at speed, the hull leans into the turn (to the left: +Z roll), more standing.
      // Standing, the body also rolls from one track to the other as it goes (RIG-17): the roll of one image no longer tells its lean, measured at the end of this test.
      if (mode === 'tall') expect(roll, mode).toBeGreaterThan(0.02);
      const gap = kneeGap(robot);
      expect(Math.hypot(gap.y, gap.z), mode).toBeLessThan(0.003);
      expect(robot.moving).toBe(true);
      for (let i = 0; i < 60; i++) step(0);
      expect(Math.abs(hull.rotation.x - rest), mode).toBeLessThan(0.002);
      expect(robot.moving, mode).toBe(false);
      if (mode !== 'humanoid') continue;
      // The humanoid's lean into a turn: its mean roll over a second (about one stride) of a turn
      // driven along its heading, once the turn is set.
      let x = 0, lean = 0;
      const drive = (turn: number) => {
        clock += 50;
        heading += turn * 0.05;
        x -= Math.sin(heading) * 1.3 * 0.05;
        z -= Math.cos(heading) * 1.3 * 0.05;
        robot.setPose(flat);
        robot.update([x, 0, z], heading);
      };
      for (let i = 0; i < 20; i++) drive(0);
      for (let i = 0; i < 10; i++) drive(1.5);
      for (let i = 0; i < 20; i++) {
        drive(1.5);
        lean += (hull.rotation.z + robot.group.getObjectByName('BODY_ankles')!.rotation.z) / 20;
      }
      expect(lean, mode).toBeGreaterThan(0.05);
    }
  } finally {
    performance.now = realNow;
  }
  robot.dispose();
});

test('RIG-3 : du tank levé à l’humanoïde, une séquence douce ; le cou garde son attitude, le genou reste sur le tibia', async () => {
  const { robot } = await load();
  const flat = { left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } };
  const neck = robot.group.getObjectByName('PIVOT_neck_lift')!;
  const hull = robot.group.getObjectByName('CHASSIS')!;
  const realNow = performance.now;
  let clock = 1000;
  performance.now = () => clock;
  try {
    robot.mode('tall');
    robot.pointHead(0.02, 0, 0);
    settle(robot);
    robot.update([0, 0, 0], 0);
    robot.mode('humanoid');
    robot.pointHead(0.52, 0, 0);
    let frames = 0;
    let lastEye = -Infinity;
    while (robot.moving && frames < 60) {
      clock += 50;
      frames++;
      robot.setPose(flat);
      robot.update([0, 0, 0], 0);
      robot.group.updateMatrixWorld(true);
      const gap = kneeGap(robot);
      expect(Math.hypot(gap.y, gap.z)).toBeLessThan(0.003);
      // The neck stays upright in the room while the hull stands up around it.
      expect(Math.abs(neck.rotation.x + hull.rotation.x - Math.PI / 2)).toBeLessThan(0.35);
      // The eyes rise without going back down.
      expect(eye(robot).y).toBeGreaterThan(lastEye - 0.01);
      lastEye = eye(robot).y;
    }
    // The legs take 0.85 s (the arms keep their turn from the tall tank, RIG-10), then still.
    expect(frames).toBeGreaterThanOrEqual(15);
    expect(frames).toBeLessThanOrEqual(34);
  } finally {
    performance.now = realNow;
  }
  robot.dispose();
});

test('RIG-5 : bras articulés dans la caisse, limites par mode, pas d’appel de dessin en plus', async () => {
  const { robot } = await load();
  robot.mode('compact');
  settle(robot);
  const hull = (robot as unknown as { hullMesh: Mesh }).hullMesh;
  const position = hull.geometry.getAttribute('position');
  const rest = Float32Array.from(position.array as Float32Array);
  let meshes = 0;
  robot.group.traverse(node => { if ((node as Mesh).isMesh) meshes++; });
  // Every joint of greg's arm is found on both sides.
  for (const side of ['L', 'R'] as const) {
    const limits = robot.armLimits(side);
    for (const joint of ['plate', 'shoulder', 'reach', 'elbow', 'ram', 'wrist', 'fingerA1', 'fingerA2', 'fingerB1', 'fingerB2']) {
      expect(limits[joint as keyof typeof limits], `${side} ${joint}`).toBeDefined();
    }
  }
  // Compact (the export's pose): the plate only turns the arm down (120°), the arm keeps its turn,
  // the elbow opens 90°.
  expect(robot.armPose('L', { plate: 170, shoulder: 90, elbow: 120 })).toMatchObject({ plate: 0, shoulder: 0, elbow: 90 });
  expect(robot.armPose('L', { plate: -200, elbow: 0 })).toMatchObject({ plate: -120 });
  robot.armPose('L', { plate: 0 });
  // A ram does not come out while the fingers hang: they lift first (greg).
  expect(robot.armPose('L', { ram: 0.03 })).toMatchObject({ ram: 0.03, fingerA1: 90, fingerB1: 90 });
  robot.armPose('L', { ram: 0, fingerA1: 0, fingerB1: 0 });
  // Back to rest: the vertices are those of the model.
  const drift = () => {
    let most = 0;
    for (let i = 0; i < rest.length; i++) most = Math.max(most, Math.abs((position.array as Float32Array)[i]! - rest[i]!));
    return most;
  };
  expect(drift()).toBeLessThan(1e-5);
  // Each joint moves some vertices, only arm ones, never to NaN.
  const moved = (joint: string, value: number) => {
    robot.armPose('L', { [joint]: value });
    const now = position.array as Float32Array;
    const shifts: number[][] = [];
    for (let i = 0; i < rest.length; i += 3) {
      for (let k = 0; k < 3; k++) expect(Number.isFinite(now[i + k]!)).toBe(true);
      const d = [0, 1, 2].map(k => now[i + k]! - rest[i + k]!);
      if (Math.hypot(...d) > 1e-5) shifts.push(d);
    }
    robot.armPose('L', { [joint]: 0, fingerA1: 0, fingerB1: 0 });
    return shifts;
  };
  for (const [joint, value] of [['plate', -90], ['reach', 0.05], ['elbow', 45], ['ram', 0.05], ['wrist', 90], ['fingerA1', 90], ['fingerA2', 45], ['fingerB1', 90], ['fingerB2', 45]] as const) {
    const shifts = moved(joint, value);
    expect(shifts.length, joint).toBeGreaterThan(0);
    expect(shifts.length * 3, joint).toBeLessThan(rest.length / 2);
  }
  // The shoulder's ram slides its rod and the elbow out without bending anything (greg: no
  // deformation at the rod's exit): the parts that move all move by the same 5 cm.
  const rod = moved('reach', 0.05);
  expect(drift()).toBeLessThan(1e-5);
  const sliding = rod.filter(d => Math.abs(Math.hypot(...d) - 0.05) < 1e-4);
  expect(sliding.length).toBeGreaterThan(0);
  // Stowed (RIG-12), the arms stay folded along the hull, standing too.
  robot.mode('humanoid');
  settle(robot);
  expect(robot.armPose('L', {})).toMatchObject({ plate: 0, shoulder: 0, elbow: 0, fingerA1: 0 });
  // Standing: the arms raised, opened and brought down; elbows bent in front.
  robot.deploy(true);
  robot.mode('humanoid');
  settle(robot);
  expect(robot.armPose('L', {})).toMatchObject({ plate: -190, shoulder: 180, elbow: 150, reach: 0.02, ram: 0, fingerA1: 90, fingerB1: 90 });
  // RIG-9: hanging at the side, the forearm bent in front (the robot's front is −Z).
  robot.group.updateMatrixWorld(true);
  const at = (name: string) => robot.group.worldToLocal(robot.group.getObjectByName(name)!.getWorldPosition(new Vector3()));
  const [shoulderAt, elbowAt, wristAt] = ['PIVOT_shoulder_L_pitch', 'PIVOT_elbow_L', 'PIVOT_wrist_L'].map(at) as [Vector3, Vector3, Vector3];
  expect(elbowAt.y).toBeLessThan(shoulderAt.y - 0.03);
  expect(wristAt.z).toBeLessThan(elbowAt.z - 0.02);
  expect(robot.armPose('R', { plate: 400 })).toMatchObject({ plate: 190 });
  expect(moved('shoulder', 90).length).toBeGreaterThan(0);
  robot.armPose('L', { shoulder: 180 });
  // Tall tank (RIG-11b, greg 2026-12-21 6 h 42): the arms in the compact's folded pose, the plate
  // swings them forward and down (−150° at most), the hinge opens to the side (RIG-13).
  robot.mode('tall');
  robot.deploy(false);
  settle(robot);
  expect(robot.armPose('L', {})).toMatchObject({ plate: 0, shoulder: 0, elbow: 0 });
  expect(robot.armPose('L', { plate: -200, shoulder: 120 })).toMatchObject({ plate: -150, shoulder: 90 });
  robot.armPose('L', { plate: -120, shoulder: 0, elbow: 60 });
  robot.group.updateMatrixWorld(true);
  const [tallElbow, tallWrist] = ['PIVOT_elbow_L', 'PIVOT_wrist_L'].map(at) as [Vector3, Vector3];
  expect(tallWrist.y, 'the forearm comes down from the elbow').toBeLessThan(tallElbow.y - 0.02);
  robot.armPose('L', { plate: 0, elbow: 0 });
  // Back to compact: folded again.
  robot.mode('compact');
  settle(robot);
  expect(robot.armPose('L', {})).toMatchObject({ plate: 0, shoulder: 0, elbow: 0 });
  expect(drift()).toBeLessThan(1e-5);
  let after = 0;
  robot.group.traverse(node => { if ((node as Mesh).isMesh) after++; });
  expect(after).toBe(meshes);
  robot.dispose();
});

test('RIG-10 : en se levant, les bras s’ouvrent sur la charnière, tournent sur la plaque, puis se replient coude en haut', async () => {
  const { robot } = await load();
  const realNow = performance.now;
  let clock = 1000;
  performance.now = () => clock;
  try {
    robot.mode('compact');
    settle(robot);
    robot.update([0, 0, 0], 0);
    // RIG-11b (greg 2026-12-21 6 h 42): the tall tank keeps the compact's arms, folded.
    robot.mode('tall');
    for (let frame = 0; frame < 60 && robot.moving; frame++) {
      clock += 50;
      robot.update([0, 0, 0], 0);
      expect(robot.armPose('L', {})).toMatchObject({ plate: 0, shoulder: 0 });
    }
    // Out (RIG-12): in front of the hull, on the shut hinge.
    robot.deploy(true);
    for (let frame = 0; frame < 60 && robot.moving; frame++) {
      clock += 50;
      robot.update([0, 0, 0], 0);
      expect(robot.armPose('L', {})!.shoulder).toBe(0);
    }
    expect(robot.armPose('L', {})).toMatchObject({ plate: -95, elbow: 70, fingerA1: 90 });
    // Standing: the arms open sideways, turn half round on the plate, fold back elbow on top.
    robot.mode('humanoid');
    const seen: { plate: number; shoulder: number }[] = [];
    for (let frame = 0; frame < 60 && robot.moving; frame++) {
      clock += 50;
      robot.update([0, 0, 0], 0);
      const pose = robot.armPose('L', {})!;
      seen.push({ plate: pose.plate, shoulder: pose.shoulder });
    }
    // The plate only turns the arm on itself once it is open sideways (hinge at 90°).
    for (const [i, pose] of seen.entries()) if (i > 0 && pose.plate !== seen[i - 1]!.plate && pose.plate > -189) expect(pose.shoulder).toBeCloseTo(90, 0);
    expect(seen.some(pose => pose.plate < -90)).toBe(true);
    expect(robot.armPose('L', {})).toMatchObject({ plate: -190, shoulder: 180, elbow: 150, fingerA1: 90 });
  } finally {
    performance.now = realNow;
  }
  robot.dispose();
});

test('RIG-10 : la pince s’ouvre en écartant les doigts, se ferme par les phalanges sans qu’elles se croisent', async () => {
  const { robot } = await load();
  robot.mode('tall');
  settle(robot);
  // Wide open: A up, B down, about the forearm's line; shut together: tips meet, no further.
  expect(robot.hand('L', 1, 0)).toMatchObject({ fingerA1: 180, fingerB1: 0, fingerA2: 0, fingerB2: 0 });
  expect(robot.hand('L', 0, 1)).toMatchObject({ fingerA1: 90, fingerB1: 90, fingerA2: fingerContact(0), fingerB2: fingerContact(0) });
  // A phalanx asked past the contact is stopped there.
  expect(robot.armPose('L', { fingerA2: 90, fingerB2: 90 })).toMatchObject({ fingerA2: fingerContact(0), fingerB2: fingerContact(0) });
  // A ram lifts the pair, keeping its spread.
  robot.armPose('L', { fingerA1: 20, fingerB1: 0, fingerA2: 0, fingerB2: 0 });
  expect(robot.armPose('L', { ram: 0.03 })).toMatchObject({ fingerA1: 100, fingerB1: 80 });
  robot.armPose('L', { ram: 0 });
  // Carrying: the hand shuts on the object, and lets go after.
  robot.holdObject(true);
  const held = robot.armPose('L', {})!;
  expect(held.fingerA1 - held.fingerB1).toBeGreaterThan(30);
  expect(held.fingerA2).toBeCloseTo(fingerContact((held.fingerA1 - held.fingerB1) / 2), 5);
  robot.holdObject(false);
  expect(robot.armPose('L', {})).toMatchObject({ fingerA1: 0, fingerB1: 0, fingerA2: 0, fingerB2: 0 });
  robot.dispose();
});

test('RIG-13 : l’épaule se tourne vers un objet posé sur le côté, la main y arrive', async () => {
  const { robot } = await load();
  const realNow = performance.now;
  let clock = 1000;
  performance.now = () => clock;
  const frame = (ms = 50) => { clock += ms; robot.update([0, 0, 0], 0); robot.crouch(0); };
  robot.deploy(true);
  try {
    for (const mode of ['tall', 'humanoid'] as const) {
      robot.mode(mode);
      settle(robot);
      for (let i = 0; i < 40; i++) frame();
      const aside: [number, number, number] = [0.2, 0.05, -0.28];
      robot.grip({ kind: 'take', at: aside, size: [0.05, 0.05, 0.05], by: 'R' });
      frame(GRIP_SECONDS.reach * 1000 - 50);
      frame(GRIP_SECONDS.hand * 1000 + 50);
      expect(new Vector3(...robot.heldPoint()!).distanceTo(new Vector3(...aside)), mode).toBeLessThan(0.05);
      const shoulder = robot.armPose('R', {})!.shoulder!;
      expect(Math.abs(shoulder - (mode === 'tall' ? 0 : 180)), mode).toBeGreaterThan(8);
      for (let i = 0; i < 30; i++) frame();
      robot.grip({ kind: 'put', at: aside, size: [0.05, 0.05, 0.05], by: 'R' });
      for (let i = 0; i < 50; i++) frame();
    }
  } finally {
    performance.now = realNow;
    robot.dispose();
  }
});

test('RIG-11 : le bras va chercher l’objet, le tient dans la pince en roulant, le pose où il va', async () => {
  const { robot } = await load();
  const realNow = performance.now;
  let clock = 1000;
  performance.now = () => clock;
  const frame = (ms = 50) => { clock += ms; robot.update([0, 0, 0], 0); robot.crouch(0); };
  // Only the gestures of the grip here: the small ones at rest have their own test (RIG-13).
  robot.restless(true);
  robot.deploy(true);
  try {
    for (const mode of ['tall', 'humanoid'] as const) {
      robot.mode(mode);
      settle(robot);
      for (let i = 0; i < 40; i++) frame();
      const standing = eye(robot).y;
      const lying: [number, number, number] = [0.06, 0.03, -0.3];
      robot.grip({ kind: 'take', at: lying, size: [0.05, 0.05, 0.05], by: 'R' });
      expect(robot.moving).toBe(true);
      // Until the hand shuts, the thing stays where it lay; the hand gets there.
      frame(GRIP_SECONDS.reach * 1000 - 50);
      expect(robot.heldPoint()).toEqual(lying);
      frame(GRIP_SECONDS.hand * 1000 + 50);
      const shut = new Vector3(...robot.heldPoint()!);
      // Tall tank: the compact's gesture, elbow on top, hinge folded (0°). Standing: both rams out
      // and the knees bent, the bust bowed and the elbow nearly straight: the hand gets there too
      // (RIG-11b, greg 2026-12-21 5 h 53 and 6 h 42-46).
      expect(shut.distanceTo(new Vector3(...lying)), `${mode}: the hand reaches the thing`).toBeLessThan(0.08);
      // RIG-13: the shoulder turns towards the thing, no more than it needs right ahead.
      if (mode === 'tall') expect(robot.armPose('R', {})!.shoulder).toBeLessThan(20);
      else {
        expect(robot.armPose('R', {})).toMatchObject({ reach: 0.06, ram: 0.06 });
        expect(eye(robot).y, 'the knees bend').toBeLessThan(standing - 0.08);
      }
      // Carried: in the hand, ahead of the robot, and it moves with the robot.
      for (let i = 0; i < 20; i++) frame();
      expect(eye(robot).y, 'up again').toBeCloseTo(standing, 2);
      const carried = new Vector3(...robot.heldPoint()!);
      expect(carried.z, mode).toBeLessThan(-0.1);
      robot.group.position.x = 1;
      expect(robot.heldPoint()![0] - carried.x).toBeCloseTo(1, 5);
      robot.group.position.x = 0;
      // Put down: in the hand until it opens, then where the game puts it.
      const landing: [number, number, number] = [-0.05, 0.03, -0.28];
      robot.grip({ kind: 'put', at: landing, size: [0.05, 0.05, 0.05], by: 'R' });
      frame(300);
      expect(robot.heldPoint()).toBeDefined();
      frame(350);
      expect(robot.heldPoint()).toBeUndefined();
      for (let i = 0; i < 40; i++) frame();
      expect(robot.moving).toBe(false);
      // Home again, as the mode holds its arms (out, RIG-12).
      expect(robot.armPose('R', {})).toMatchObject(mode === 'tall' ? { plate: -95, shoulder: 0, elbow: 70 } : { plate: -190, shoulder: 180, elbow: 150, fingerA1: 90 });
    }
    // Compact: no arms to use (greg 2026-12-21 5 h 53). The thing is where the game puts it; once
    // the tank stands up, the arms come out and take it in hand.
    robot.mode('compact');
    for (let i = 0; i < 60; i++) frame();
    robot.grip({ kind: 'take', at: [0.06, 0.03, -0.3], size: [0.05, 0.05, 0.05], by: 'R' });
    for (let i = 0; i < 10; i++) frame();
    expect(robot.moving).toBe(false);
    expect(robot.heldPoint()).toBeUndefined();
    expect(robot.armPose('R', {})).toMatchObject({ plate: 0, shoulder: 0, elbow: 0, fingerA1: 0 });
    robot.mode('tall');
    for (let i = 0; i < 100 && robot.moving; i++) frame();
    expect(robot.heldPoint()![2]).toBeLessThan(-0.1);
    expect(robot.armPose('R', {})).toMatchObject({ shoulder: 0 });
    robot.grip({ kind: 'put', at: [0.06, 0.03, -0.3], size: [0.05, 0.05, 0.05], by: 'R' });
    for (let i = 0; i < 60; i++) frame();
    // A wide thing is taken with both hands: the game says so (MAINS-1), the model shows it.
    robot.grip({ kind: 'take', at: [0, 0.05, -0.3], size: [0.2, 0.1, 0.15], by: 'both' });
    for (let i = 0; i < 30; i++) frame();
    expect(robot.armPose('L', {})!.fingerA2).toBeGreaterThan(0);
    expect(robot.armPose('R', {})!.fingerA2).toBeGreaterThan(0);
    robot.grip({ kind: 'put', at: [0, 0.05, -0.3], size: [0.2, 0.1, 0.15], by: 'both' });
    for (let i = 0; i < 60; i++) frame();
    // The hand is the game's choice, not the model's: a small thing on the right taken by the left hand.
    const before = robot.armPose('R', {});
    robot.grip({ kind: 'take', at: [0.06, 0.03, -0.3], size: [0.05, 0.05, 0.05], by: 'L' });
    for (let i = 0; i < 30; i++) frame();
    expect(robot.armPose('L', {})!.fingerA2).toBeGreaterThan(0);
    expect(robot.armPose('R', {})).toMatchObject({ plate: before!.plate, elbow: before!.elbow, fingerA2: 0 });
  } finally {
    performance.now = realNow;
  }
  robot.dispose();
});

test('RIG-12 : bras rangés ou sortis, du tank levé à l’humanoïde ; un objet pris pendant la sortie attend les bras', async () => {
  const { robot } = await load();
  const realNow = performance.now;
  let clock = 1000;
  performance.now = () => clock;
  const run = (each?: () => void) => {
    for (let i = 0; i < 100 && (i === 0 || robot.moving); i++) {
      clock += 50;
      robot.update([0, 0, 0], 0);
      robot.crouch(0);
      each?.();
    }
  };
  try {
    robot.mode('tall');
    settle(robot);
    run();
    // Stowed: standing up and coming down never move the arms from the hull.
    const folded = () => expect(robot.armPose('L', {})).toMatchObject({ plate: 0, shoulder: 0, elbow: 0, fingerA1: 0 });
    robot.mode('humanoid');
    run(folded);
    robot.mode('tall');
    run(folded);
    // Out while standing, then stowed again: the arm opens sideways to turn over, both ways.
    robot.mode('humanoid');
    run();
    for (const out of [true, false]) {
      robot.deploy(out);
      run(() => {
        const { plate, shoulder } = robot.armPose('R', {})!;
        if (plate < -1 && plate > -179) expect(shoulder).toBeCloseTo(90, 0);
      });
      expect(robot.armPose('R', {})).toMatchObject(out ? { plate: -190, shoulder: 180, elbow: 150 } : { plate: 0, shoulder: 0, elbow: 0, fingerA1: 0 });
    }
    // A thing taken while the arms come out: it stays where it lies until they are there.
    const lying: [number, number, number] = [0.06, 0.03, -0.3];
    robot.mode('tall');
    run();
    robot.deploy(true);
    clock += 100;
    robot.update([0, 0, 0], 0);
    robot.grip({ kind: 'take', at: lying, size: [0.05, 0.05, 0.05], by: 'R' });
    robot.holdObject(true);
    clock += 100;
    robot.update([0, 0, 0], 0);
    expect(robot.heldPoint()).toEqual(lying);
    run();
    expect(robot.heldPoint()![1]).toBeGreaterThan(0.08);
  } finally {
    performance.now = realNow;
  }
  robot.dispose();
});

test('RIG-14 : aucune face du châssis à l’envers ; le ventre et le logement du cou sont jaunes', async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  scene.updateMatrixWorld(true);
  const hull = scene.getObjectByName('CHASSIS_mesh') as Mesh;
  // Measured again: the bounds written in the file are those of the packed coordinates.
  hull.geometry.boundingBox = hull.geometry.boundingSphere = null;
  const mesh = new Mesh(hull.geometry, new MeshBasicMaterial());
  mesh.applyMatrix4(hull.matrixWorld);
  mesh.updateMatrixWorld(true);
  const box = new Box3().setFromObject(mesh);
  const color = hull.geometry.getAttribute('color');
  const first = (from: Vector3, way: Vector3, side: typeof FrontSide | typeof DoubleSide) => {
    mesh.material.side = side;
    return new Raycaster(from, way).intersectObject(mesh)[0];
  };
  let hits = 0, yellow = 0;
  for (const up of [1, -1]) {
    for (let i = 1; i < 24; i++) for (let k = 1; k < 24; k++) {
      const from = new Vector3(box.min.x + (box.max.x - box.min.x) * i / 24 + 1e-4, up > 0 ? 1 : -1, box.min.z + (box.max.z - box.min.z) * k / 24 + 1e-4);
      const way = new Vector3(0, -up, 0);
      const drawn = first(from, way, FrontSide), there = first(from, way, DoubleSide);
      if (!there) continue;
      hits++;
      expect(drawn?.distance, `${up} ${i} ${k}`).toBeCloseTo(there.distance, 4);
      // Between the two side members, the hull is yellow: from above (the deck, the neck's housing) and below (the belly).
      if (Math.abs(from.x) < 0.045 && color.getX(there.face!.a) > 3 * color.getZ(there.face!.a)) yellow++;
    }
  }
  expect(hits).toBeGreaterThan(300);
  expect(yellow).toBeGreaterThan(150);
});

test('RIG-15 : en humanoïde, la tête tourne sans toucher les épaules, même au plus bas ; le cou télescopique ne se sépare pas', async () => {
  const { robot } = await load();
  const { neck } = ROBOT_MODES.humanoid;
  const flat = { left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } };
  const part = (name: string) => robot.group.getObjectByName(name) as Mesh;
  // The parts seen from above, in squares of 5 mm: the highest point of the body, the lowest one of the head.
  const relief = (mesh: Mesh, side: 1 | -1) => {
    const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
    const squares = new Map<string, number>();
    const corners = [new Vector3(), new Vector3(), new Vector3()], point = new Vector3();
    for (let k = 0; k < (index?.count ?? position.count); k += 3) {
      corners.forEach((corner, j) => corner.fromBufferAttribute(position, index ? index.getX(k + j) : k + j).applyMatrix4(mesh.matrixWorld));
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12 - i; j++) {
        point.set(0, 0, 0).addScaledVector(corners[0]!, i / 12).addScaledVector(corners[1]!, j / 12).addScaledVector(corners[2]!, (12 - i - j) / 12);
        const key = `${Math.round(point.x / 0.005)},${Math.round(point.z / 0.005)}`;
        const known = squares.get(key);
        if (known === undefined || point.y * side > known * side) squares.set(key, point.y);
      }
    }
    return squares;
  };
  for (const out of [false, true]) {
    robot.deploy(out);
    robot.mode('humanoid');
    settle(robot);
    robot.setPose(flat);
    robot.pointHead(neck.min, 0, 0);
    robot.group.updateMatrixWorld(true);
    const body = relief(part('CHASSIS_mesh'), 1);
    for (const pitch of [0, -0.4, -RAISED_AIM.down]) for (let yaw = -90; yaw <= 90; yaw += 15) {
      robot.pointHead(neck.min, yaw * Math.PI / 180, pitch);
      robot.group.updateMatrixWorld(true);
      let room = Infinity;
      for (const [key, low] of relief(part('PIVOT_head_pitch_mesh'), -1)) room = Math.min(room, low - (body.get(key) ?? -Infinity));
      expect(room, `arms ${out ? 'out' : 'stowed'}, yaw ${yaw}, pitch ${pitch}`).toBeGreaterThan(0.005);
    }
  }
  // From the lowest to the highest head: rod, tube and cylinder overlap, seen along the neck.
  const along = (name: string) => {
    const mesh = part(name), frame = robot.group.getObjectByName('PIVOT_neck_lift')!;
    const position = mesh.geometry.getAttribute('position');
    const z = Array.from({ length: position.count }, (_, i) => frame.worldToLocal(mesh.localToWorld(new Vector3().fromBufferAttribute(position, i))).z);
    return { top: Math.min(...z), foot: Math.max(...z) };
  };
  for (let lift = neck.min; lift <= neck.max + 1e-6; lift += HEAD.step) {
    robot.pointHead(lift, 0, 0);
    robot.group.updateMatrixWorld(true);
    const [cylinder, tube, rod] = ['PIVOT_neck_lift_mesh', 'neck_stage_mesh', 'SLIDE_neck_mesh'].map(along) as [{ top: number; foot: number }, { top: number; foot: number }, { top: number; foot: number }];
    expect(tube.foot - cylinder.top, `${lift}: the tube holds in the cylinder`).toBeGreaterThan(0.01);
    expect(rod.foot - tube.top, `${lift}: the rod holds in the tube`).toBeGreaterThan(0.01);
    expect(eye(robot).y, `${lift}: the eyes`).toBeCloseTo(robotDimensions.eyeHeight + lift, 1);
  }
  robot.dispose();
});
