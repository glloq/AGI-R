import { expect, test } from 'vitest';
import { BodyLife, SETTLE } from '../src/rendering/robot-body-life';

const STILL = { speed: 0, turn: 0, accel: 0 };
const FPS = 30;

test('prototype « humanoïde vivant » : à l’arrêt, sans geste au repos, le corps ne demande aucune image', () => {
  const life = new BodyLife();
  life.calm = true;
  for (let i = 1; i <= 10 * FPS; i++) {
    expect(life.update(i / FPS, 1 / FPS, 1, STILL, 0, 0)).toBeUndefined();
    expect(life.busy).toBe(false);
    expect(life.restless(i / FPS)).toBe(false);
  }
  // Not standing (tank, tall tank): nothing either, even on the way.
  expect(life.update(11, 1 / FPS, 0, { speed: 1.3, turn: 0, accel: 0 }, 1.3 / FPS, 0)).toBeUndefined();
});

test('prototype « humanoïde vivant » : la foulée suit le chemin (cadence proche de 1 Hz), dans ses bornes, et retombe à zéro à l’arrêt', () => {
  const life = new BodyLife();
  life.calm = true;
  const cruise = { speed: 1.3, turn: 0, accel: 0 };
  const rolls: number[] = [];
  let t = 0;
  for (let i = 0; i < 6 * FPS; i++) {
    t += 1 / FPS;
    const out = life.update(t, 1 / FPS, 1, cruise, 1.3 / FPS, 0)!;
    expect(Math.abs(out.roll)).toBeLessThanOrEqual(0.03 + 1e-9);
    expect(Math.abs(out.twist)).toBeLessThanOrEqual(0.04 + 1e-9);
    expect(out.lift).toBeLessThanOrEqual(0);
    expect(out.lift).toBeGreaterThan(-0.03);
    // The plates only go forward from their rest.
    expect(Math.min(out.plate.L, out.plate.R)).toBeGreaterThanOrEqual(0);
    if (i >= 3 * FPS) rolls.push(out.roll);
  }
  const crossings = rolls.filter((roll, i) => i > 0 && roll * rolls[i - 1]! < 0).length;
  // Two crossings a stride: between 0.7 and 1.2 strides a second at cruising speed.
  expect(crossings / 2 / 3).toBeGreaterThan(0.7);
  expect(crossings / 2 / 3).toBeLessThan(1.2);
  // The robot stops: the stride fades, then nothing is left to draw.
  let last: ReturnType<BodyLife['update']>;
  for (let i = 0; i < 2.5 * FPS; i++) {
    t += 1 / FPS;
    last = life.update(t, 1 / FPS, 1, STILL, 0, 0);
  }
  expect(last).toBeUndefined();
  expect(life.busy).toBe(false);
});

test('prototype « humanoïde vivant » : au repos, des gestes espacés, puis plus rien après une minute', () => {
  const life = new BodyLife();
  let drawn = 0, late = 0;
  for (let i = 1; i <= 100 * FPS; i++) {
    const now = i / FPS;
    const busy = life.update(now, 1 / FPS, 1, STILL, 0, 0) !== undefined || life.restless(now);
    if (busy && now <= 60) drawn++;
    if (busy && now > SETTLE.asleep + SETTLE.seconds + SETTLE.pause[1]) late++;
  }
  // Some gestures in the first minute, on less than a third of its images; asleep afterwards.
  expect(drawn).toBeGreaterThan(0);
  expect(drawn / (60 * FPS)).toBeLessThan(1 / 3);
  expect(late).toBe(0);
});
