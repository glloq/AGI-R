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
  run(seconds: number, turn = 0, forward = 0, boosted = turn !== 0) {
    let arms = 0, head = 0, pose: MoodPose = NEUTRAL_MOOD;
    for (let t = 0; t < seconds; t += TICK) {
      this.now += TICK;
      this.dizzy.update({ turn, forward }, this.now, boosted);
      pose = this.dizzy.pose(NEUTRAL_MOOD);
      arms = Math.max(arms, pose.stagger?.arms ?? 0);
      head = Math.max(head, Math.abs(pose.headRoll));
    }
    return { arms, head, pose };
  }
}

test('moins de 2 s de rotation boostée, ou tourner longtemps sans boost, ne donne pas le tournis', () => {
  const bench = new Bench();
  bench.run(2, 3);
  expect(bench.run(6).pose).toBe(NEUTRAL_MOOD);
  bench.run(30, 1.8, 0, false);
  expect(bench.run(1).pose).toBe(NEUTRAL_MOOD);
});

test('plus R-01 a tourné longtemps, plus il titube fort et longtemps, jusqu’à 15 s ; puis il se remet', () => {
  const after = (seconds: number) => {
    const bench = new Bench();
    const spinning = bench.run(seconds, 4);
    // Spinning, the arms stay down (greg): only the head leans.
    expect(spinning.arms).toBe(0);
    const { arms, head } = bench.run(1.5);
    let lasts = 1.5;
    while (bench.dizzy.active && lasts < 20) { bench.run(TICK / 2); lasts += TICK; }
    expect(bench.dizzy.pose(NEUTRAL_MOOD)).toBe(NEUTRAL_MOOD);
    return { arms, head, lasts, birds: bench.dizzy.birds };
  };
  const [short, middle, most, more] = [after(3), after(8), after(15.5), after(25)];
  expect(middle.head).toBeGreaterThan(short.head * 1.2);
  expect(most.head).toBeGreaterThan(middle.head * 1.2);
  expect(short.lasts).toBeLessThan(4);
  expect(middle.lasts).toBeGreaterThan(short.lasts + 1);
  expect(most.lasts).toBeGreaterThan(6);
  expect(more.lasts).toBeCloseTo(most.lasts, 1);
  expect(short.birds).toBe(0);
  expect(most.birds).toBeGreaterThan(1);
});

test('repartir le remet plus vite ; tourner dans l’autre sens le « dévisse »', () => {
  const bench = new Bench();
  bench.run(15, 4);
  bench.run((STAGGER.least + STAGGER.more) / 3 + 0.2, 0, 1);
  expect(bench.dizzy.active).toBe(false);
  const back = new Bench();
  back.run(6, 4);
  back.run(5.8, -4);
  expect(back.run(4).pose).toBe(NEUTRAL_MOOD);
});

test('dans ses yeux, l’image penche à peine (2° au plus)', () => {
  const bench = new Bench();
  bench.run(15, 4);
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
