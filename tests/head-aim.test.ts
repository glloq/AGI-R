import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { headSight } from '../src/runtime/head-sight';
import { robotLampEmitter } from '../src/runtime/lighting';
import { AIM, clampAim, REST_AIM } from '../src/runtime/robot-body';
import { World } from '../src/runtime/world';

const close = (actual: readonly number[], expected: readonly number[]) => expected.forEach((value, axis) => expect(actual[axis]).toBeCloseTo(value, 6));

it('la visée de la tête : lacet, tangage, roulis, et l’axe commun caméra, lampe, projecteur', () => {
  // Straight ahead (heading 0 looks toward −Z), then a quarter turn to the left.
  close(headSight([0, 0, 0], 0, 0, [0, 0, 0]).direction, [0, 0, -1]);
  close(headSight([0, 0, 0], 0, 0, [Math.PI / 2, 0, 0]).direction, [-1, 0, 0]);
  close(headSight([0, 0, 0], 0, 0, [0, Math.PI / 4, 0]).direction, [0, Math.SQRT1_2, -Math.SQRT1_2]);
  // Leaning right: the up of the head tips towards the robot's right (+X when facing −Z).
  const lean = headSight([0, 0, 0], 0, 0, [0, 0, 0.3]);
  expect(lean.up[0]).toBeCloseTo(Math.sin(0.3), 6);
  expect(lean.up[1]).toBeCloseTo(Math.cos(0.3), 6);
  // The lamp sits on the same axis, a few centimetres in front of the eye.
  const sight = headSight([1, 0, 2], 0.4, 0.05, [0.5, -0.2, 0.1]);
  const lamp = robotLampEmitter([1, 0, 2], 0.4, 0.05, [0.5, -0.2, 0.1]);
  close(lamp.cone!.direction, sight.direction);
  const offset = lamp.origin.map((value, axis) => value - sight.eye[axis]!);
  close(offset.map(value => value / Math.hypot(...offset)), sight.direction);
});

it('les limites : ±90° de côté, ±45° en haut et en bas, ±45° de penché', () => {
  expect(clampAim([3, -2, 1])).toEqual([Number(AIM.yaw.toFixed(3)), -Number(AIM.pitch.toFixed(3)), Number(AIM.roll.toFixed(3))]);
  expect(clampAim([Number.NaN, 0.1234, 0])).toEqual([0, 0.123, 0]);
});

it('l’action « aim » tourne la tête, la lampe suit, l’instantané la garde', () => {
  const shell = createClosedRoom('a', 'Tête', { width: 4, depth: 4, height: 2.5 });
  const room = roomSchema.parse({ ...shell, spawn: [0, 0, 0] });
  const world = new World(room);
  expect(world.body.aim).toEqual(REST_AIM);
  expect(world.apply({ type: 'aim', yaw: 2, pitch: 0.2, roll: -0.3 })).toBe(true);
  expect(world.body.aim).toEqual([1.571, 0.2, -0.3]);
  const restored = World.restore(room, JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(restored.body.aim).toEqual([1.571, 0.2, -0.3]);
  // Older snapshots without an aim: the rest aim.
  const old = world.snapshot();
  const body: Partial<typeof old.body> = { ...old.body };
  delete body.aim;
  expect(World.restore(room, { ...old, body: body as typeof old.body })?.body.aim).toEqual(REST_AIM);
  // An aim beyond the limits is refused on restore.
  expect(World.restore(room, { ...old, body: { ...old.body, aim: [3, 0, 0] } })).toBeUndefined();
});
