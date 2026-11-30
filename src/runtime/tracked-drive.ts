import { robotDimensions } from './robot';

function approach(value: number, target: number, step: number) {
  return value + Math.max(-step, Math.min(step, target - value));
}

const maxTurnSpeed = 1.8;
const angularBraking = 10;

export class TrackedDrive {
  private speed = 0;
  private angularSpeed = 0;

  stop() {
    this.speed = 0;
    this.angularSpeed = 0;
  }

  advance(throttle: number, steering: number, seconds: number, headingError?: number) {
    // Brake early when the orbit controls request a specific heading.
    const targetTurn = headingError === undefined
      ? -steering * maxTurnSpeed
      : Math.sign(headingError) * Math.min(maxTurnSpeed, Math.sqrt(2 * angularBraking * Math.abs(headingError)));
    const braking = Math.abs(targetTurn) < Math.abs(this.angularSpeed);
    const targetSpeed = throttle * robotDimensions.speed * (throttle < 0 ? 0.65 : 1);
    this.speed = approach(this.speed, targetSpeed, (throttle === 0 ? 5 : 3) * seconds);
    this.angularSpeed = approach(this.angularSpeed, targetTurn, (braking ? angularBraking : 6) * seconds);
    const turn = this.angularSpeed * seconds;
    if (headingError !== undefined && Math.sign(turn) === Math.sign(headingError) &&
      Math.abs(turn) >= Math.abs(headingError)) {
      this.angularSpeed = 0;
      return { speed: this.speed, turn: headingError };
    }
    return { speed: this.speed, turn };
  }
}
