import { DOOR_SECONDS, swingGeometry } from '../content/door-swing';
import type { Entity } from '../content/room';

type Vec3 = [number, number, number];

/**
 * The drawn motion of a door (docs/engine/28): the world opens and closes a door at once; the
 * view moves its leaf there over `seconds` of simulation time, eased at both ends. A reversal
 * mid-way starts from where the leaf is drawn. Simulation time: a paused game freezes it, a
 * replay draws the same frames.
 */
export class DoorMotion {
  private from: number;
  private start: number;
  private open: boolean;

  constructor(open: boolean, now: number) {
    this.open = open;
    this.from = open ? 1 : 0;
    this.start = now;
  }

  /** Share of the opening drawn now (0 closed, 1 open), and whether it is still moving. */
  update(open: boolean, now: number, seconds: number): { progress: number; moving: boolean } {
    if (now < this.start) {
      // A new run of the world (its clock went back): the leaf is where the door is.
      this.from = open ? 1 : 0;
      this.start = now;
      this.open = open;
    } else if (open !== this.open) {
      this.from = this.raw(now, seconds);
      this.start = now;
      this.open = open;
    }
    const raw = this.raw(now, seconds);
    return { progress: raw * raw * (3 - 2 * raw), moving: raw > 0 && raw < 1 };
  }

  private raw(now: number, seconds: number) {
    const target = this.open ? 1 : 0;
    if (seconds <= 0) return target;
    const step = Math.max(0, now - this.start) / seconds;
    return this.open ? Math.min(1, this.from + step) : Math.max(0, this.from - step);
  }
}

/** Duration of the drawn motion of a door. */
export const doorSeconds = (entity: Entity) =>
  entity.mechanism?.type === 'door' ? entity.mechanism.seconds ?? DOOR_SECONDS : 0;

/**
 * Where a door is drawn at `progress` of its opening, from its closed place: a sliding leaf
 * along its travel, a hinged leaf turned about its hinge line (`turn` radians about world axis
 * `axis`, right hand: 1 is y, three.js `rotation.y`).
 */
export function doorPose(entity: Entity, closed: Vec3, progress: number): { position: Vec3; turn: number; axis: 0 | 1 | 2 } {
  const mechanism = entity.mechanism;
  if (mechanism?.type !== 'door') return { position: closed, turn: 0, axis: 1 };
  if (!mechanism.swing) {
    const [tx, ty, tz] = mechanism.travel;
    return { position: [closed[0] + progress * tx, closed[1] + progress * ty, closed[2] + progress * tz], turn: 0, axis: 1 };
  }
  const { hinge, axis, sign } = swingGeometry(closed, entity.size, mechanism.swing);
  const turn = sign * progress * Math.PI / 2;
  // The two other axes, in right-hand order: a turn of θ about `axis` takes (a, b) to (a cos − b sin, a sin + b cos).
  const a = (axis + 1) % 3;
  const b = (axis + 2) % 3;
  const [da, db] = [closed[a]! - hinge[a]!, closed[b]! - hinge[b]!];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const position = [...closed] as Vec3;
  position[a] = hinge[a]! + da * c - db * s;
  position[b] = hinge[b]! + da * s + db * c;
  return { position, turn, axis };
}
