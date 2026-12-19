import { describe, expect, it } from 'vitest';
import { SERVO, axisRate, servoPitch } from '../src/audio/head-servo';

describe('SONS-7: head servos whine like a real hobby servo', () => {
  it('jumps to a high plateau as soon as an axis moves, a fast move a little higher', () => {
    const slow = servoPitch(0.3, 0), fast = servoPitch(2.5, 0);
    expect(slow).toBeGreaterThanOrEqual(SERVO.plateau);
    expect(fast).toBeGreaterThan(slow);
    expect(fast).toBeLessThan(SERVO.plateau * 1.2);
    expect(servoPitch(40, 0)).toBeCloseTo(fast);
  });
  it('gives the second axis its own, higher pitch', () => {
    expect(servoPitch(1, 1)).toBeGreaterThan(servoPitch(1, 0));
  });
  it('stays silent at rest or on a jitter', () => {
    expect(servoPitch(0, 0)).toBe(0);
    expect(servoPitch(SERVO.quiet / 2, 1)).toBe(0);
    expect(axisRate(0.1, 0)).toBe(0);
    expect(axisRate(-0.1, 0.1)).toBeCloseTo(1);
  });
});
