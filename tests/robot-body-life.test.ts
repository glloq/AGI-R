import { expect, test } from 'vitest';
import { ArmLife } from '../src/rendering/robot-arm-life';
import { BodyLife, SETTLE } from '../src/rendering/robot-body-life';

const STILL = { speed: 0, turn: 0, accel: 0 };
const FPS = 30;

test('RIG-17 : à l’arrêt, sans geste au repos, le corps ne demande aucune image', () => {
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

test('RIG-17 : la foulée suit le chemin (cadence proche de 1 Hz), dans ses bornes, et retombe à zéro à l’arrêt', () => {
  const life = new BodyLife();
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
  life.calm = true;
  for (let i = 0; i < 2.5 * FPS; i++) {
    t += 1 / FPS;
    last = life.update(t, 1 / FPS, 1, STILL, 0, 0);
  }
  expect(last).toBeUndefined();
  expect(life.busy).toBe(false);
});

test('RIG-17 : au repos, des gestes espacés, puis plus rien après une minute', () => {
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

const cruise = { speed: 1.3, turn: 0, accel: 0 };
const size = (out: ReturnType<BodyLife['update']>) => out ? Math.abs(out.roll) + Math.abs(out.twist) + Math.abs(out.pitch) + Math.abs(out.lift) + out.plate.L + out.plate.R : 0;

test('RIG-17 : la foulée s’efface pendant un geste de la main, sans à-coup, et revient après', () => {
  const life = new BodyLife();
  let t = 0, last = 0, jump = 0;
  const go = (seconds: number, steady: boolean) => {
    for (let i = 0; i < seconds * FPS; i++) {
      t += 1 / FPS;
      const out = life.update(t, 1 / FPS, 1, cruise, 1.3 / FPS, 0, steady);
      jump = Math.max(jump, Math.abs((out?.roll ?? 0) - last));
      last = out?.roll ?? 0;
    }
    return size(life.update(t, 1 / FPS, 1, cruise, 0, 0, steady));
  };
  expect(go(3, false)).toBeGreaterThan(0.1);
  expect(go(2, true)).toBeLessThan(1e-3);
  expect(go(3, false)).toBeGreaterThan(0.1);
  expect(jump).toBeLessThan(0.01);
});

test('RIG-17 : « animations réduites » coupe la foulée, le regard et les gestes', () => {
  const life = new BodyLife();
  life.calm = true;
  for (let i = 1; i <= 5 * FPS; i++) {
    expect(life.update(i / FPS, 1 / FPS, 1, { speed: 1.3, turn: 1, accel: 1 }, 1.3 / FPS, 1 / FPS)).toBeUndefined();
    expect(life.busy).toBe(false);
  }
});

test('RIG-17 : bras sortis, le corps suit l’horloge des bras : un seul geste au repos à la fois', () => {
  const arms = new ArmLife(), life = new BodyLife();
  let together = 0;
  for (let i = 1; i <= 60 * FPS; i++) {
    const now = i / FPS;
    const out = life.update(now, 1 / FPS, 1, STILL, 0, 0, false, arms.rest);
    if (out && typeof arms.rest === 'object') together++;
    // Between two gestures of the arms, the body only finishes its own, and asks for nothing.
    if (arms.rest === 'idle') expect(size(out)).toBeLessThan(0.02);
    if (arms.rest !== undefined) expect(life.restless(now)).toBe(false);
    arms.update(now, 'humanoid', { L: true, R: true }, STILL);
  }
  expect(together).toBeGreaterThan(3 * FPS);
});

test('RIG-17 : un geste au repos interrompu par le départ s’efface sans saut', () => {
  const life = new BodyLife();
  let t = 0, last = 0;
  while (Math.abs(last) < 0.03 && t < 20) last = life.update(t += 1 / FPS, 1 / FPS, 1, STILL, 0, 0)?.roll ?? 0;
  expect(Math.abs(last)).toBeGreaterThan(0.03);
  for (let i = 0; i < 10; i++) {
    const roll = life.update(t += 1 / FPS, 1 / FPS, 1, cruise, 1.3 / FPS, 0)?.roll ?? 0;
    expect(Math.abs(roll - last)).toBeLessThan(0.014);
    last = roll;
  }
});
