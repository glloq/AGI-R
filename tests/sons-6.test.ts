import { describe, expect, it } from 'vitest';
import { CLATTER_LINKS, GearWatch, RC, clatterRate, clatterSamples, motorStrain, recordedRate, whineLevel } from '../src/audio/track-motors';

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
