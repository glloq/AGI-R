import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BETA_ROBOT_BUDGET, BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { robotDimensions } from '../src/runtime/robot';
import { HEAD, HUMANOID_LIFT } from '../src/runtime/robot-body';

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
  // greg (2026-12-14): the hull upright above the feet, the head level above it, the thighs
  // straight down onto the shins, the feet still on the tracks.
  const hull = robot.group.getObjectByName('CHASSIS')!;
  expect(hull.rotation.x).toBeCloseTo(Math.PI / 2, 3);
  expect(Math.abs(eye(robot).z)).toBeLessThan(0.05);
  const thighs = new Box3().setFromObject(robot.group.getObjectByName('PIVOT_hip_L_mesh')!);
  const shins = new Box3().setFromObject(robot.group.getObjectByName('SLIDE_shins_mesh')!);
  expect(thighs.min.y).toBeCloseTo(shins.max.y, 2);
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
  robot.update([0, 0, -0.1], 0);
  expect(robot.beltPhases[0]).toBeCloseTo(0.1, 5);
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
  const standing = shins.position.y;
  robot.crouch(0.5);
  expect(shins.position.y).toBeLessThan(standing * 0.5);
  robot.crouch(0);
  expect(shins.position.y).toBeCloseTo(standing, 6);
  // The sleeve of each telescopic shin rises with the knee and still covers the rod from the foot.
  robot.setPose({ left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } });
  robot.group.updateMatrixWorld(true);
  const sleeve = new Box3().setFromObject(robot.group.getObjectByName('SLIDE_shins_mesh')!);
  const thighs = new Box3().setFromObject(robot.group.getObjectByName('PIVOT_hip_L_mesh')!);
  expect(sleeve.max.y).toBeCloseTo(thighs.min.y, 2);
  const track = new Box3().setFromObject(robot.group.getObjectByName('PIVOT_track_L_mesh')!);
  expect(sleeve.min.y).toBeLessThan(track.max.y);
  robot.dispose();
});
