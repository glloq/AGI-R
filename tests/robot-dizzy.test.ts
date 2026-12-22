import { expect, test } from 'vitest';
import { ArmLife } from '../src/rendering/robot-arm-life';
import { Dizziness, STAGGER } from '../src/runtime/robot-dizzy';
import { NEUTRAL_MOOD, type MoodPose } from '../src/runtime/robot-mood';

// RIG-16 (greg 2026-12-22): turning round for a while makes R-01 dizzy.
const TICK = 1 / 30;
class Bench {
  readonly dizzy = new Dizziness();
  now = 10;
  /** Turns at `turn` rad/s for `seconds`; the largest sway of the arms and lean of the head seen. */
  run(seconds: number, turn = 0, forward = 0) {
    let arms = 0, head = 0, pose: MoodPose = NEUTRAL_MOOD;
    for (let t = 0; t < seconds; t += TICK) {
      this.now += TICK;
      this.dizzy.update({ turn, forward }, this.now);
      pose = this.dizzy.pose(NEUTRAL_MOOD);
      arms = Math.max(arms, pose.stagger?.arms ?? 0);
      head = Math.max(head, Math.abs(pose.headRoll));
    }
    return { arms, head, pose };
  }
}

test('un demi-tour ou un virage ordinaire ne donne pas le tournis', () => {
  const bench = new Bench();
  bench.run(1.7, 1.8);
  expect(bench.run(3).pose).toBe(NEUTRAL_MOOD);
  bench.run(30, 0.5, 0.6);
  expect(bench.run(1).pose).toBe(NEUTRAL_MOOD);
});

test('après plusieurs tours, R-01 titube à l’arrêt, puis se remet tout seul ; plus il a tourné, plus c’est fort', () => {
  const little = new Bench(), much = new Bench();
  expect(little.run(4.2, 1.8).arms).toBe(0);
  // Spinning, the arms stay down (greg): only the head leans.
  const spinning = much.run(7, 3.2);
  expect(spinning.arms).toBe(0);
  expect(spinning.head).toBeGreaterThan(0.2);
  const a = little.run(1.5), b = much.run(1.5);
  expect(a.arms).toBeGreaterThan(0.1);
  expect(b.arms).toBeGreaterThan(a.arms * 1.5);
  expect(little.dizzy.birds).toBe(0);
  expect(much.dizzy.birds).toBe(1);
  much.run(STAGGER.least + STAGGER.more);
  expect(much.dizzy.active).toBe(false);
  expect(much.dizzy.pose(NEUTRAL_MOOD)).toBe(NEUTRAL_MOOD);
});

test('repartir le remet plus vite ; tourner dans l’autre sens le « dévisse »', () => {
  const bench = new Bench();
  bench.run(7, 3.2);
  bench.run(STAGGER.least / 2, 0, 1);
  bench.run(STAGGER.more / 2, 0, 1);
  expect(bench.dizzy.active).toBe(false);
  const back = new Bench();
  back.run(4, 3.2);
  back.run(3.9, -3.2);
  expect(back.run(2).pose).toBe(NEUTRAL_MOOD);
});

test('dans ses yeux, l’image penche à peine (2° au plus)', () => {
  const bench = new Bench();
  bench.run(8, 3.2);
  let most = 0;
  for (let i = 0; i < 120; i++) {
    bench.run(TICK / 2);
    most = Math.max(most, Math.abs(bench.dizzy.eyeRoll()));
  }
  expect(most).toBeGreaterThan(0.01);
  expect(most).toBeLessThanOrEqual(0.0351);
});

test('les bras sortis battent l’air l’un après l’autre, sauf celui qui porte', () => {
  const still = { speed: 0, turn: 0, accel: 0 };
  const life = new ArmLife();
  life.calm = true;
  const pose = (phase: number, arms: number, free = { L: true, R: true }) => {
    let out = life.update(1, 'humanoid', free, still);
    for (let t = 1.05; t < 3; t += 0.05) out = life.update(t, 'humanoid', free, still, { arms, phase });
    return out!;
  };
  const rest = pose(0, 0).L.shoulder!;
  const left = pose(Math.PI / 2, 1);
  expect(Math.abs(left.L.shoulder!)).toBeGreaterThan(Math.abs(rest) + 40);
  expect(Math.abs(left.L.shoulder!)).toBeGreaterThan(Math.abs(left.R.shoulder!) + 20);
  expect(life.busy).toBe(true);
  expect(Math.abs(new ArmLife().update(1, 'humanoid', { L: false, R: false }, still, { arms: 1, phase: 0 })?.L.shoulder ?? 0)).toBe(0);
});
