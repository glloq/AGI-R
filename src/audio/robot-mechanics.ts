import type { RobotModeId } from '../content/robot-modes';

export type RobotMechanicalSound = 'turn' | 'neckOut' | 'neckIn' | 'jump' | 'stand' | 'down';

/** Only a real pose change makes sound. Mode changes take precedence over their implicit neck/aim changes. */
export function robotPoseSound(beforeMode: RobotModeId, mode: RobotModeId, neckDelta: number): RobotMechanicalSound | undefined {
  if (beforeMode !== mode) {
    if (mode === 'humanoid') return 'stand';
    if (beforeMode === 'humanoid') return 'down';
  }
  return Math.abs(neckDelta) > 0.001 ? neckDelta > 0 ? 'neckOut' : 'neckIn' : undefined;
}

/** One servo onset per sweep. Damped tail/jitter don't retrigger it; a real reversal can. */
export class HeadMotor {
  private direction = 0;
  private since = Infinity;
  private idle = Infinity;

  step(delta: number, seconds: number) {
    this.since += seconds;
    if (Math.abs(delta) / seconds < 0.21) {
      this.idle += seconds;
      if (this.idle > 0.13) this.direction = 0;
      return false;
    }
    const direction = Math.sign(delta);
    this.idle = 0;
    if (direction === this.direction || Math.abs(delta) / seconds < 0.65 || this.since < 0.30) return false;
    this.direction = direction;
    this.since = 0;
    return true;
  }

  reset() {
    this.direction = 0;
    this.idle = Infinity;
  }
}
