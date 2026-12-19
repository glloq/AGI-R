import { describe, expect, it } from 'vitest';
import { SERVO, ServoTeeth } from '../src/audio/head-servo';

describe('SONS-7: head servos click over their teeth', () => {
  const clicks = (delta: number, ticks: number) => {
    const teeth = new ServoTeeth();
    let count = 0;
    for (let i = 0; i < ticks; i++) count += teeth.step(delta, 1 / 30).length;
    return count;
  };
  it('clicks once per tooth, faster when the head turns faster', () => {
    expect(clicks(0.5 / 30, 30)).toBeGreaterThanOrEqual(Math.floor(0.5 * SERVO.teeth));
    expect(clicks(0.5 / 30, 30)).toBeLessThanOrEqual(Math.ceil(0.5 * SERVO.teeth) + 1);
    expect(clicks(2 / 30, 30)).toBeGreaterThan(clicks(0.5 / 30, 30));
    expect(clicks(-2 / 30, 30)).toBe(clicks(2 / 30, 30));
  });
  it('stays silent at rest or on a jitter, and never buzzes', () => {
    expect(clicks(0, 30)).toBe(0);
    expect(clicks(0.001, 30)).toBe(0);
    expect(clicks(20 / 30, 30)).toBeLessThanOrEqual(SERVO.most + 1);
  });
  it('places the clicks inside the tick', () => {
    const teeth = new ServoTeeth();
    for (let i = 0; i < 10; i++) for (const at of teeth.step(3 / 30, 1 / 30)) {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(1 / 30);
    }
  });
  it('gives each axis its own note', () => {
    expect(SERVO.notes[0]).not.toBe(SERVO.notes[1]);
  });
});
