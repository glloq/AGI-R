import { robotDimensions } from './robot';

function approach(value: number, target: number, step: number) {
  return value + Math.max(-step, Math.min(step, target - value));
}

const maxTurnSpeed = 1.8;
const angularBraking = 10;

export class TrackedDrive {
  private speed = 0;
  private angularSpeed = 0;

  get state() {
    return { speed: this.speed, angularSpeed: this.angularSpeed };
  }

  restore({ speed, angularSpeed }: { speed: number; angularSpeed: number }) {
    this.speed = speed;
    this.angularSpeed = angularSpeed;
  }

  /** Caps the forward or backward speed (pushing a block, ADR 0083): it picks up again from there. */
  limit(max: number) {
    if (Math.abs(this.speed) > max) this.speed = Math.sign(this.speed) * max;
  }

  stop() {
    this.speed = 0;
    this.angularSpeed = 0;
  }

  advance(throttle: number, steering: number, seconds: number) {
    const targetTurn = -steering * maxTurnSpeed;
    const braking = Math.abs(targetTurn) < Math.abs(this.angularSpeed);
    const targetSpeed = throttle * robotDimensions.speed * (throttle < 0 ? 0.65 : 1);
    this.speed = approach(this.speed, targetSpeed, (throttle === 0 ? 5 : 3) * seconds);
    this.angularSpeed = approach(this.angularSpeed, targetTurn, (braking ? angularBraking : 6) * seconds);
    return { speed: this.speed, turn: this.angularSpeed * seconds };
  }
}
