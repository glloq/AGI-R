import { describe, expect, it } from 'vitest';
import { CLATTER_LINKS, GearWatch, RC, TOY, clatterRate, clatterSamples, motorStrain, toyMotor } from '../src/audio/track-motors';

describe('SONS-6: track motors of a toy with a gearbox', () => {
  it('turns a toy motor faster with speed, its gearbox following the rotor (SONS-6e)', () => {
    const slow = toyMotor(0.1, false, false), fast = toyMotor(1, false, false);
    expect(fast.spin).toBeGreaterThan(slow.spin);
    expect(fast.buzz).toBeCloseTo(fast.spin * TOY.buzz);
    expect(fast.pinion).toBeCloseTo(fast.spin * TOY.pinion);
    expect(fast.reducer).toBeCloseTo(fast.spin * TOY.reducer);
    expect(toyMotor(1, false, true).spin).toBeGreaterThan(fast.spin);
    expect(toyMotor(1, true, false).spin).toBeLessThan(fast.spin);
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
