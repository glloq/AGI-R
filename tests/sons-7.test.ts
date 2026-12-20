import { describe, expect, it } from 'vitest';
import { SERVO, ServoSweep, axisRate, servoKnocks, servoVoice } from '../src/audio/head-servo';

describe('SONS-7: head servos knock low and muffled, quicker as the head turns faster', () => {
  it('follows the speed of the head: slow is sparse and soft, fast is quick and louder (SONS-7b/7d)', () => {
    const slow = servoVoice(0.3, 0), fast = servoVoice(3, 0);
    expect(slow.ticks).toBeGreaterThanOrEqual(SERVO.slow);
    expect(fast.ticks).toBeGreaterThan(slow.ticks * 2);
    expect(fast.level).toBeGreaterThan(slow.level);
    expect(servoVoice(40, 0)).toEqual(fast);
  });
  it('stays low: no knock body above 350 Hz (« éviter les bruits aigus »)', () => {
    for (const rate of [0.2, 1, 3, 10]) for (const axis of [0, 1] as const) {
      expect(servoVoice(rate, axis).pitch).toBeLessThanOrEqual(350);
    }
    expect(SERVO.muffle).toBeLessThanOrEqual(1500);
  });
  it('knocks quicker on a long fast sweep, not on a slow one', () => {
    const sweep = new ServoSweep();
    const first = sweep.step([3, 0], 1 / 30)[0];
    let last = first;
    for (let i = 0; i < 30; i++) last = sweep.step([3, 0], 1 / 30)[0];
    expect(last.ticks).toBeGreaterThan(first.ticks * 1.15);
    expect(sweep.step([0, 0], 1 / 30)[0].ticks).toBe(0);
    expect(sweep.step([3, 0], 1 / 30)[0].ticks).toBeCloseTo(first.ticks, 5);
  });
  it('gives the second axis its own, lower knock', () => {
    expect(servoVoice(1, 1).pitch).toBeLessThan(servoVoice(1, 0).pitch);
  });
  it('counts the knocks by time, whatever the frame rate', () => {
    for (const frame of [1 / 144, 1 / 60, 1 / 20]) {
      let phase = 1, count = 0;
      for (let t = 0; t < 1 - 1e-9; t += frame) {
        const step = servoKnocks(phase, 10, frame);
        phase = step.phase;
        count += step.at.length;
      }
      expect(count).toBeGreaterThanOrEqual(10);
      expect(count).toBeLessThanOrEqual(11);
    }
    expect(servoKnocks(1, 10, 0.05).at[0]).toBe(0);
    expect(servoKnocks(0.5, 0, 0.05).at).toEqual([]);
  });
  it('stays silent at rest or on a jitter', () => {
    expect(servoVoice(0, 0)).toEqual({ ticks: 0, pitch: 0, level: 0 });
    expect(servoVoice(SERVO.quiet / 2, 1).ticks).toBe(0);
    expect(axisRate(0.1, 0)).toBe(0);
    expect(axisRate(-0.1, 0.1)).toBeCloseTo(1);
  });
});
