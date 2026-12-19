import { describe, expect, it } from 'vitest';
import { SERVO, STRIDE, ServoWatch, StrideWatch, headRate, servoLevel } from '../src/audio/robot-servos';
import { CLATTER_LINKS, GearWatch, RC, clatterRate, clatterSamples, motorStrain, recordedRate, whineLevel } from '../src/audio/track-motors';

describe('SONS-6: servos of R-01', () => {
  it('whines while the head moves, higher and louder the faster, silent at rest', () => {
    expect(servoLevel(0).gain).toBe(0);
    expect(servoLevel(SERVO.quiet / 2).gain).toBe(0);
    const slow = servoLevel(0.5), fast = servoLevel(3);
    expect(slow.gain).toBeGreaterThan(0);
    expect(fast.pitch).toBeGreaterThan(slow.pitch);
    expect(fast.gain).toBeGreaterThan(slow.gain);
    expect(servoLevel(-3)).toEqual(fast);
  });
  it('measures the head from aim and neck', () => {
    expect(headRate([0.1, 0, 0], 0, 0.1)).toBeCloseTo(1);
    expect(headRate([0, 0, 0], 0.01, 0.1)).toBeCloseTo(1);
    expect(headRate([0.1, 0, 0], 0, 0)).toBe(0);
  });
  it('ticks once at the end of a real sweep, not after a jitter', () => {
    const watch = new ServoWatch();
    expect(watch.step(2, 0.05)).toBeUndefined();
    expect(watch.step(0, 0.05)).toBeUndefined();
    for (let i = 0; i < 5; i++) expect(watch.step(2, 0.05)).toBeUndefined();
    expect(watch.step(0, 0.05)).toBe('tick');
    expect(watch.step(0, 0.05)).toBeUndefined();
  });
  it('steps left and right, quicker when the humanoid goes faster, still when it stops', () => {
    const count = (speed: number) => {
      const legs = new StrideWatch();
      const steps: number[] = [];
      for (let i = 0; i < 60; i++) { const leg = legs.step(speed, 1 / 30); if (leg !== undefined) steps.push(leg); }
      return steps;
    };
    expect(count(0)).toEqual([]);
    const slow = count(0.2), fast = count(STRIDE.full);
    expect(fast.length).toBeGreaterThan(slow.length);
    expect(slow.slice(0, 4)).toEqual([0, 1, 0, 1]);
  });
});

describe('SONS-6: track motors of a small RC car pushed to the max', () => {
  it('revs the loop much higher at full speed, boost higher still, winding down at rest', () => {
    expect(recordedRate(1, false, false)).toBeGreaterThan(1.1);
    expect(recordedRate(1, false, true)).toBeGreaterThan(recordedRate(1, false, false));
    expect(recordedRate(1, true, false)).toBeLessThan(recordedRate(1, false, false));
    expect(recordedRate(0, false, false)).toBe(RC.rateIdle);
  });
  it('whines thin and high with speed', () => {
    expect(whineLevel(0, false, false).gain).toBe(0);
    expect(whineLevel(1, false, false).pitch).toBeGreaterThan(whineLevel(0.2, false, false).pitch);
    expect(whineLevel(1, false, false).pitch).toBeLessThan(800);
  });
  it('pulls harder on a sudden start only', () => {
    expect(motorStrain(0, 1)).toBeCloseTo(1 + RC.strain);
    expect(motorStrain(0.5, 0.5)).toBe(1);
    expect(motorStrain(1, 0)).toBe(1);
  });
  it('clacks its gears when a track drives again the other way', () => {
    const gear = new GearWatch();
    expect(gear.step(1, 0.05)).toBe(false);
    expect(gear.step(0, 0.05)).toBe(false);
    expect(gear.step(-1, 0.05)).toBe(true);
    expect(gear.step(-1, 0.05)).toBe(false);
    for (let i = 0; i < 30; i++) gear.step(0, 0.05);
    expect(gear.step(1, 0.05)).toBe(false);
  });
  it('clatters one click per track link, faster with speed (SONS-6c)', () => {
    expect(clatterRate(1.2)).toBeCloseTo(1.2 / (RC.link * CLATTER_LINKS));
    expect(clatterRate(-0.6)).toBeCloseTo(clatterRate(0.6));
    const samples = clatterSamples(8000);
    expect(samples.length).toBe(8000);
    expect(samples).toEqual(clatterSamples(8000));
    // Clicks, not a hiss: most of the second is silent.
    const quiet = samples.filter(value => Math.abs(value) < 1e-3).length;
    expect(quiet / samples.length).toBeGreaterThan(0.7);
  });
});
