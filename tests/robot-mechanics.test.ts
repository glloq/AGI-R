import { describe, expect, it } from 'vitest';
import { HeadMotor, robotPoseSound } from '../src/audio/robot-mechanics';

describe('R-01 mechanical sounds', () => {
  it('plays the composite instead of the neck while changing to and from humanoid', () => {
    expect(robotPoseSound('tall', 'humanoid', 0.19)).toBe('stand');
    expect(robotPoseSound('humanoid', 'compact', -0.3)).toBe('down');
  });
  it('stays quiet when a requested pose did not actually change', () => {
    expect(robotPoseSound('tall', 'tall', 0)).toBeUndefined();
    expect(robotPoseSound('tall', 'tall', 0.1)).toBe('neckOut');
    expect(robotPoseSound('tall', 'tall', -0.1)).toBe('neckIn');
  });
  it('starts on motion, not jitter, and only once for a continuous sweep', () => {
    const motor = new HeadMotor();
    expect(motor.step(0.001, 1 / 30)).toBe(false);
    expect(motor.step(0.05, 1 / 30)).toBe(true);
    for (let i = 0; i < 15; i++) expect(motor.step(0.05, 1 / 30)).toBe(false);
    expect(motor.step(-0.05, 1 / 30)).toBe(true);
    for (let i = 0; i < 10; i++) expect(motor.step(0, 1 / 30)).toBe(false);
    expect(motor.step(-0.05, 1 / 30)).toBe(true);
  });
});
