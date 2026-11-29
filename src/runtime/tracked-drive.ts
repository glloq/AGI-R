import { robotDimensions } from './robot';

function approach(value: number, target: number, step: number) {
  return value + Math.max(-step, Math.min(step, target - value));
}

export class TrackedDrive {
  private speed = 0;
  private angularSpeed = 0;

  stop() {
    this.speed = 0;
    this.angularSpeed = 0;
  }

  advance(throttle: number, steering: number, seconds: number) {
    const targetSpeed = throttle * robotDimensions.speed * (throttle < 0 ? 0.65 : 1);
    this.speed = approach(this.speed, targetSpeed, (throttle === 0 ? 5 : 3) * seconds);
    this.angularSpeed = approach(this.angularSpeed, -steering * 1.8, (steering === 0 ? 10 : 6) * seconds);
    return { speed: this.speed, turn: this.angularSpeed * seconds };
  }
}
