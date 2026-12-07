import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { aimToward, headSight } from '../src/runtime/head-sight';
import { pickHit } from '../src/runtime/editor-pick';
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

it('viser un point : l’inverse exact de la ligne de visée, et le point touché sur la boîte la plus proche', () => {
  let seed = 3;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 200; i++) {
    const player = [next() * 4 - 2, next(), next() * 4 - 2];
    const heading = next() * 8 - 4;
    const head = next() * 0.08 - 0.08;
    const target = [player[0]! + next() * 6 - 3, player[1]! + next() * 2 - 0.5, player[2]! + next() * 6 - 3];
    const [yaw, pitch] = aimToward(player, heading, head, target);
    expect(Math.abs(yaw)).toBeLessThanOrEqual(Math.PI);
    const sight = headSight(player, heading, head, [yaw, pitch, 0]);
    const to = target.map((value, axis) => value - sight.eye[axis]!);
    const distance = Math.hypot(...to);
    close(sight.direction, to.map(value => value / distance));
  }
  // Straight ahead: heading 0 looks toward −Z; a point to the left (−X) is a positive yaw.
  const [ahead] = aimToward([0, 0, 0], 0, 0, [0, 0.34, -2]);
  expect(ahead).toBeCloseTo(0, 9);
  expect(aimToward([0, 0, 0], 0, 0, [-1, 0.34, -1])[0]).toBeCloseTo(Math.PI / 4, 9);
  expect(aimToward([0, 0, 0], 0, 0, [0, 1.34, -1])[1]).toBeCloseTo(Math.PI / 4, 9);
  // The nearest box hit, with the point on its face; nothing hit: none.
  const entities = [
    { id: 'far', position: [0, 0.5, -5], size: [1, 1, 1] },
    { id: 'near', position: [0, 0.5, -2], size: [1, 1, 1] },
  ] as unknown as Parameters<typeof pickHit>[0]['entities'];
  const hit = pickHit({ entities }, [0, 0.5, 0], [0, 0, -1])!;
  expect(hit.entity.id).toBe('near');
  close(hit.point, [0, 0.5, -1.5]);
  expect(pickHit({ entities }, [0, 0.5, 0], [0, 0, 1])).toBeUndefined();
});
