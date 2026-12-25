import type { Entity } from '../content/room';
import type { RobotModeId } from '../content/robot-modes';
import { GRAVITY } from './terrain';

type Position = Entity['position'];

/** A thing thrown, on its way (MAINS-8). Where it lay before R-01 took it stays in the gripper's placements until it lands. */
export interface Flight { readonly entity: Entity; readonly at: Position; readonly velocity: Position; readonly bounced: boolean; /** Ticks in the air. */ readonly ticks: number }

/** A thing is thrown this far above where R-01 looks (radians). */
const LOFT = 0.6;
/** How far a light thing goes on the flat, fully charged (m): one hand, both. Folded, R-01 throws nothing. */
export const THROW_REACH: Readonly<Record<RobotModeId, readonly [number, number]>> = { compact: [0, 0], tall: [2, 1], humanoid: [3.5, 2] };
/** A short charge still goes this share of it; the heaviest thing the hand lifts, that share. */
const LEAST = 0.3;
const LADEN = 0.6;
/** Standing, the thing leaves the hand this high (m), over the shoulder; the tank throws it from where it holds it. */
export const OVERHEAD = 0.8;
/** Longer than this in the air (ticks), or sliding on something it cannot rest on, it is lost: it goes back where it was. */
const LOST = 150;

/** The speed a thing leaves the hand at: `reach` metres away on the flat, from `high` above the floor. */
export function throwVelocity(reach: number, high: number, heading: number, yaw: number, pitch: number): Position {
  const flat = Math.cos(LOFT);
  const speed = Math.sqrt(GRAVITY * reach * reach / (2 * flat * flat * (Math.max(0, high) + reach * Math.tan(LOFT))));
  const up = Math.max(-0.5, Math.min(1.3, LOFT + pitch)), way = heading + yaw;
  return [-Math.sin(way) * Math.cos(up) * speed, Math.sin(up) * speed, -Math.cos(way) * Math.cos(up) * speed];
}

/** How far a thing goes at that charge (0..1): `share` of what the hand lifts is its mass. */
export const throwReach = (mode: RobotModeId, both: boolean, power: number, share: number) =>
  THROW_REACH[mode][both ? 1 : 0] * (LEAST + (1 - LEAST) * power) * (1 - (1 - LADEN) * Math.min(1, share));

/** What the flight asks the room: the free share of a way, and what lies under a point no higher than `below`. */
export interface Air {
  clear(from: Position, to: Position, margin: number): number;
  /** `rests`: a thing put there stays there (not a lift, nor the edge of a thin wall). */
  under(x: number, z: number, below: number, entity: Entity): { readonly height: number; readonly rests: boolean };
}

/** One tick of a flight: level first, then up or down. It bounces once, softly; `landed`: at rest where it is, `lost`: it never will be. */
export function fly(flight: Flight, seconds: number, air: Air): { readonly flight: Flight; readonly end?: 'landed' | 'lost' } {
  const { entity, at } = flight, half = entity.size[1] / 2;
  const margin = 0.45 * Math.min(...entity.size);
  let [vx, vy, vz] = flight.velocity, { bounced } = flight;
  let [x, y, z] = at;
  vy -= GRAVITY * seconds;
  if (vx || vz) {
    const free = air.clear(at, [x + vx * seconds, y, z + vz * seconds], margin);
    if (free < 1) {
      // A wall: it comes back a little, or drops along it.
      const back = bounced ? 0 : -0.2;
      const near = Math.max(0, free - 0.02);
      x += vx * seconds * near; z += vz * seconds * near;
      vx *= back; vz *= back;
      bounced = true;
    } else { x += vx * seconds; z += vz * seconds; }
  }
  const ticks = flight.ticks + 1;
  let end: 'landed' | 'lost' | undefined = ticks >= LOST ? 'lost' : undefined;
  if (vy > 0) {
    if (air.clear([x, y, z], [x, y + vy * seconds, z], margin) < 1) vy = 0;
    else y += vy * seconds;
  } else {
    const { height, rests } = air.under(x, z, y - half, entity);
    const next = y + vy * seconds;
    if (next - half > height) y = next;
    else {
      y = height + half;
      if (!bounced && vy < -1.5) { bounced = true; vy *= -0.3; vx *= 0.35; vz *= 0.35; }
      else if (rests) end = 'landed';
      else {
        // It slides off what would not keep it, the way it was going.
        const speed = Math.hypot(vx, vz), keep = speed > 0.01 ? Math.max(1, 0.5 / speed) : 0;
        vx *= keep; vz *= keep; vy = 0; bounced = true;
        if (!keep) end = 'lost';
      }
    }
  }
  return { flight: { entity, at: [x, y, z], velocity: [vx, vy, vz], bounced, ticks }, ...(end ? { end } : {}) };
}
