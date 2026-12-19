import { describe, expect, it } from 'vitest';
import { SERVO, axisRate, servoAxis, servoRate, servoSamples } from '../src/audio/head-servo';

describe('SONS-7: head servos rattle over their teeth', () => {
  it('rattles faster and louder when the head turns faster, never past its most', () => {
    const slow = servoAxis(0.5), fast = servoAxis(2.5);
    expect(slow.clicks).toBeGreaterThan(0);
    expect(fast.clicks).toBeGreaterThan(slow.clicks);
    expect(fast.gain).toBeGreaterThan(slow.gain);
    expect(servoAxis(40).clicks).toBe(SERVO.most);
    expect(servoAxis(-2.5)).toEqual(fast);
  });
  it('stays silent at rest or on a jitter', () => {
    expect(servoAxis(0)).toEqual({ clicks: 0, gain: 0 });
    expect(servoAxis(SERVO.quiet / 2).gain).toBe(0);
    expect(axisRate(0.1, 0)).toBe(0);
    expect(axisRate(-0.1, 0.1)).toBeCloseTo(1);
  });
  it('plays the shared train at the clicks asked, the second axis a little higher', () => {
    expect(servoRate(SERVO.clicks, 0)).toBeCloseTo(1);
    expect(servoRate(SERVO.clicks, 1)).toBeGreaterThan(1);
  });
  it('makes a deterministic train of tiny pings', () => {
    const samples = servoSamples(8000);
    expect(samples.length).toBe(8000);
    expect(samples).toEqual(servoSamples(8000));
    expect(samples.some(value => Math.abs(value) > 0.3)).toBe(true);
  });
});
