import { expect, test } from 'vitest';
import { ArmLife, FIDGET, type ArmMotion } from '../src/rendering/robot-arm-life';

// RIG-13 (greg 2026-12-22): the arms that are out balance the turns, swing with the speed, live at rest.
const STILL: ArmMotion = { speed: 0, turn: 0, accel: 0 };
const BOTH = { L: true, R: true };

const run = (life: ArmLife, from: number, seconds: number, motion: ArmMotion, mode: 'compact' | 'tall' | 'humanoid' = 'humanoid', free = BOTH) => {
  let out = life.update(from, mode, free, motion);
  for (let t = 0.05; t <= seconds; t += 0.05) out = life.update(from + t, mode, free, motion);
  return out;
};
const calm = () => { const life = new ArmLife(); life.calm = true; return life; };

test('au repos les épaules sont un peu ouvertes, vers l’extérieur dans chaque forme', () => {
  expect(run(calm(), 1, 3, STILL)!.L.shoulder).toBeCloseTo(-12, 0);
  expect(run(calm(), 1, 3, STILL, 'tall')!.R.shoulder).toBeCloseTo(14, 0);
  expect(run(calm(), 1, 3, STILL, 'compact')).toBeUndefined();
});

test('en tournant, le bras intérieur se lève et l’autre rentre, et inversement', () => {
  for (const mode of ['humanoid', 'tall'] as const) {
    const rest = Math.abs(run(calm(), 1, 3, STILL, mode)!.L.shoulder!);
    const left = run(calm(), 1, 3, { speed: 0.5, turn: 1.6, accel: 0 }, mode)!;
    expect(Math.abs(left.L.shoulder!), mode).toBeGreaterThan(rest + 10);
    expect(Math.abs(left.R.shoulder!), mode).toBeLessThan(rest - 6);
    const right = run(calm(), 1, 3, { speed: 0.5, turn: -1.6, accel: 0 }, mode)!;
    expect(right.R.shoulder!).toBeCloseTo(left.L.shoulder!, 3);
    expect(right.L.shoulder!).toBeCloseTo(left.R.shoulder!, 3);
  }
});

test('en tournant sur place, les bras ne se lèvent pas ; lentement, un peu ; en reculant, de l’autre côté', () => {
  const lift = (speed: number) => {
    const out = run(calm(), 1, 3, { speed, turn: 1.6, accel: 0 })!;
    return Math.abs(out.L.shoulder!) - Math.abs(out.R.shoulder!);
  };
  expect(lift(0)).toBeCloseTo(0, 5);
  expect(lift(0.2)).toBeGreaterThan(5);
  expect(lift(0.2)).toBeLessThan(lift(0.5));
  expect(lift(-0.5)).toBeCloseTo(-lift(0.5), 3);
});

test('les bras souples partent en avant au freinage et se balancent encore après', () => {
  const life = calm();
  run(life, 1, 2, STILL);
  const braking = run(life, 3, 0.4, { speed: 0.4, turn: 0, accel: -2.5 })!;
  expect(braking.L.plate!).toBeGreaterThan(4);
  life.update(3.45, 'humanoid', BOTH, STILL);
  expect(life.busy).toBe(true);
  run(life, 3.5, 3, STILL);
  expect(life.busy).toBe(false);
});

test('de petits gestes au repos, espacés, qui s’arrêtent après une minute ou avec les animations réduites', () => {
  const life = new ArmLife();
  let moving = 0;
  let last = 0;
  let frames = 0;
  for (let t = 1; t < 121; t += 0.05) {
    life.update(t, 'humanoid', BOTH, STILL);
    if (t < 3) continue;
    frames++;
    if (life.busy || life.restless(t)) { moving++; last = t; }
  }
  expect(moving).toBeGreaterThan(0);
  expect(moving / frames, 'most pictures need no drawing').toBeLessThan(0.2);
  expect(last).toBeLessThan(1 + FIDGET.asleep + FIDGET.pause[1]);
  const quiet = calm();
  run(quiet, 1, 30, STILL);
  expect(quiet.busy || quiet.restless(31)).toBe(false);
});

test('le bras qui porte un objet ne bouge pas, l’autre vit encore', () => {
  const life = calm();
  const out = run(life, 1, 3, { speed: 0.5, turn: 1.6, accel: 0 }, 'humanoid', { L: true, R: false })!;
  expect(Math.abs(out.R.shoulder!)).toBe(0);
  expect(Math.abs(out.L.shoulder!)).toBeGreaterThan(20);
});
