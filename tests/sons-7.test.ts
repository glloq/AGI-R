import { describe, expect, it } from 'vitest';
import { SERVO, ServoSweep, axisRate, servoVoice } from '../src/audio/head-servo';

describe('SONS-7: head servos whine like a real hobby servo', () => {
  it('follows the speed of the head: slow is low and soft, fast is high and loud (SONS-7b)', () => {
    const slow = servoVoice(0.3, 0), fast = servoVoice(3, 0);
    expect(slow.pitch).toBeGreaterThanOrEqual(SERVO.slow);
    expect(fast.pitch).toBeGreaterThan(slow.pitch * 1.5);
    expect(fast.level).toBeGreaterThan(slow.level);
    expect(servoVoice(40, 0)).toEqual(fast);
  });
  it('climbs higher on a long fast sweep, not on a slow one', () => {
    const sweep = new ServoSweep();
    const first = sweep.step([3, 0], 1 / 30)[0];
    let last = first;
    for (let i = 0; i < 30; i++) last = sweep.step([3, 0], 1 / 30)[0];
    expect(last.pitch).toBeGreaterThan(first.pitch * 1.15);
    expect(sweep.step([0, 0], 1 / 30)[0].pitch).toBe(0);
    expect(sweep.step([3, 0], 1 / 30)[0].pitch).toBeCloseTo(first.pitch, 0);
  });
  it('gives the second axis its own, higher pitch', () => {
    expect(servoVoice(1, 1).pitch).toBeGreaterThan(servoVoice(1, 0).pitch);
  });
  it('stays silent at rest or on a jitter', () => {
    expect(servoVoice(0, 0)).toEqual({ pitch: 0, level: 0 });
    expect(servoVoice(SERVO.quiet / 2, 1).pitch).toBe(0);
    expect(axisRate(0.1, 0)).toBe(0);
    expect(axisRate(-0.1, 0.1)).toBeCloseTo(1);
  });
});
