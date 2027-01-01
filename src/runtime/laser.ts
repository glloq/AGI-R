import { lifePlan, showsLife, type LifePlan } from '../content/life-bar';
import type { bodySides, Entity, Room } from '../content/room';
import { opticalScene, type OpticalElement } from './optics/elements';
import { traceOptics, type BeamSegment } from './optics/trace';
import { hasOptics } from './optics/has-optics';
import { SPECTRA, type Rgb } from './optics/spectrum';
import { add, cross, dot, length, normalize, sub, type ReadVec3, type Vec3 } from './optics/vec';
import type { Signal } from './signals';

/**
 * Laser shots (docs/165, ADR 0237): one short ray, whoever fires it, R-01 or an object of the room
 * (the cannons of a slime). A shot goes through the same optics as the beams of the level: mirrors
 * send it back, filters colour it, receivers light up. Unlike those beams, it stops at any solid
 * thing, a closed door included. It is worked out once, when fired; nothing runs between shots.
 */

type Armor = NonNullable<Entity['armor']>;
/** A shot asked for, in the metres of the world. */
export interface LaserOrder {
  /** The object that fires, never in its own way; none: R-01. */
  readonly shooter?: string;
  readonly from: ReadVec3;
  /** Any length: only its direction counts. */
  readonly direction: ReadVec3;
  readonly range?: number;
  /** Light for the filters and the receivers; white, as the lasers of a level, when absent. */
  readonly rgb?: Rgb;
}

/** Where one branch of a shot ended. */
export interface LaserEnd {
  readonly at: Vec3;
  /** The object it stopped on; none: R-01 (`robot`) or nothing within range. */
  readonly entity?: string;
  readonly robot?: true;
}

export interface LaserShot {
  /** Counts the shots of the room: the view tells a new shot by it. */
  readonly id: number;
  readonly shooter?: string;
  readonly segments: readonly BeamSegment[];
  readonly ends: readonly LaserEnd[];
  /** Ticks left to draw it. */
  left: number;
}

export const LASER = {
  /** Reach of a shot (m). */
  range: 40,
  /** Ticks a shot stays in the air, for the view. */
  shown: 8,
  /** Ticks between two shots of R-01. */
  cooldown: 15,
  /** Ticks a receiver stays lit by a shot. */
  lit: 15,
  /** Shots drawn at once (the oldest leaves first). */
  shots: 16,
} as const;

/** Left on a receiver that stays lit once shot. */
const KEPT = -1;

/** R-01 as a target: an id no object of a room can have. */
const ROBOT = '#robot';

export interface LaserHost {
  readonly bodies: readonly Entity[];
  /** Bodies a sight line stops at: a shot stops at them too, whatever the beams of the level do. */
  readonly opaque: readonly Entity[];
  signal(id: string): Signal | undefined;
  position(entity: Entity): ReadVec3;
  held(): readonly Entity[];
  input(id: string, port: string): Signal | undefined;
  turn(entity: Entity): number;
  /** The box of R-01, for the shots of the others. */
  robot(): { readonly centre: ReadVec3; readonly size: ReadVec3 };
}

export interface LaserState {
  readonly wait: number;
  readonly lit: Readonly<Record<string, number>>;
  /** Shots a character has taken towards its next blow. */
  readonly taken?: Readonly<Record<string, number>> | undefined;
}

/** The side of a body a point of it is on; `yaw`: where its front is. */
export function sideOf(centre: ReadVec3, size: ReadVec3, yaw: number, at: ReadVec3): (typeof bodySides)[number] {
  const x = at[0] - centre[0], z = at[2] - centre[2], up = (at[1] - centre[1]) / size[1] * 2;
  // Its box never turns: the biggest share of the way to its faces, seen from its front.
  const flat = Math.max(Math.abs(x) / size[0], Math.abs(z) / size[2]) * 2;
  if (up > 0.98 && up >= flat) return 'top';
  const ahead = x * Math.sin(yaw) + z * Math.cos(yaw), aside = x * Math.cos(yaw) - z * Math.sin(yaw);
  return Math.abs(ahead) >= Math.abs(aside) ? (ahead > 0 ? 'front' : 'back') : aside > 0 ? 'left' : 'right';
}

export class Lasers {
  /** The shots still in the air, oldest first. */
  readonly shots: LaserShot[] = [];
  /** Receivers lit by a shot, and the ticks they have left; `KEPT`: lit for good. */
  readonly lit = new Map<string, number>();
  /** Ticks before R-01 can fire again. */
  wait = 0;
  private readonly taken = new Map<string, number>();
  private fired = 0;

  constructor(private readonly host: LaserHost) {}

  /** Fires; the receivers it lights stay so for a moment (`lit`). */
  fire(order: LaserOrder): LaserShot {
    const { segments, ends, receivers } = this.trace(order, order.range ?? LASER.range);
    for (const id of receivers) {
      const mechanism = this.host.bodies.find(body => body.id === id)?.mechanism;
      this.lit.set(id, mechanism?.type === 'receiver' && mechanism.keep ? KEPT : LASER.lit);
    }
    const shot: LaserShot = {
      id: ++this.fired, ...(order.shooter !== undefined ? { shooter: order.shooter } : {}), segments, left: LASER.shown,
      ends: ends.map(({ end, at }) => (!('entity' in end) ? { at } : end.entity === ROBOT ? { at, robot: true } : { at, entity: end.entity })),
    };
    this.shots.push(shot);
    if (this.shots.length > LASER.shots) this.shots.shift();
    return shot;
  }

  /** What a shot does to a character that has weak points or takes several (docs/238 § 7); `side` unknown: on a weak point. */
  blow(entity: string, { sides, hits = 1 }: Armor, side?: (typeof bodySides)[number]): 'blow' | 'hit' | 'parried' {
    if (sides && side && !sides.includes(side)) return 'parried';
    const taken = (this.taken.get(entity) ?? 0) + 1;
    if (taken >= hits) this.taken.delete(entity); else this.taken.set(entity, taken);
    return taken >= hits ? 'blow' : 'hit';
  }

  private plans: (readonly [Entity, LifePlan])[] | undefined;
  /** The life left of each character that shows it, from 0 to 1 (docs/238 § 7); `mode`: the mood it is in, `asleep`: it shows none until it is hit. */
  lives(room: Room, mode: (entity: Entity) => string | undefined, asleep: (id: string) => boolean): ReadonlyMap<string, number> {
    this.plans ??= room.entities.flatMap(entity => { const plan = lifePlan(room, entity); return plan && showsLife(entity, plan) ? [[entity, plan] as const] : []; });
    return new Map(this.plans.filter(([{ id }]) => this.taken.has(id) || !asleep(id)).map(([entity, { total, from }]) => {
      const left = from(mode(entity));
      return [entity.id, (left - (this.taken.get(entity.id) ?? 0)) / Math.max(total, left, 1)];
    }));
  }

  /** The first thing met from `from` along `direction`, where the shot of a player who looks there has to go. */
  aim(from: ReadVec3, direction: ReadVec3, range: number = LASER.range): Vec3 {
    return this.trace({ from, direction }, range).segments[0]!.end;
  }

  /** One tick; `relit`: a receiver went dark, the signals have to be read again. */
  step(): { readonly drawn: boolean; readonly relit: boolean } {
    if (this.wait > 0) this.wait--;
    const drawn = this.shots.length > 0;
    for (const shot of this.shots) shot.left--;
    while (this.shots.length && this.shots[0]!.left <= 0) this.shots.shift();
    let relit = false;
    for (const [id, left] of this.lit) {
      if (left === KEPT) continue;
      if (left > 1) this.lit.set(id, left - 1);
      else { this.lit.delete(id); relit = true; }
    }
    return { drawn, relit };
  }

  get state(): LaserState | undefined {
    return this.wait || this.lit.size || this.taken.size ? { wait: this.wait, lit: Object.fromEntries(this.lit), ...(this.taken.size ? { taken: Object.fromEntries(this.taken) } : {}) } : undefined;
  }

  restore(state: LaserState | undefined) {
    this.shots.length = 0;
    this.lit.clear();
    this.wait = state?.wait ?? 0;
    for (const [id, left] of Object.entries(state?.lit ?? {})) this.lit.set(id, left);
    this.taken.clear();
    for (const [id, count] of Object.entries(state?.taken ?? {})) this.taken.set(id, count);
  }

  private trace(order: LaserOrder, range: number) {
    const { host } = this;
    const held = host.held();
    const found = opticalScene(host.bodies, id => host.signal(id), entity => host.position(entity), held, (id, port) => host.input(id, port), entity => host.turn(entity)).elements;
    const known = new Set(found.map(element => element.entity));
    const elements: OpticalElement[] = found.filter(element => element.entity.id !== order.shooter);
    for (const entity of host.opaque) {
      // An optical part left out is out of the way (a filter not in place): it lets the shot through.
      if (known.has(entity) || held.includes(entity) || entity.id === order.shooter || hasOptics([entity])) continue;
      elements.push({ kind: 'blocker', entity, centre: [...host.position(entity)] as Vec3, size: entity.size });
    }
    if (order.shooter !== undefined) {
      const { centre, size } = host.robot();
      elements.push({ kind: 'blocker', entity: { id: ROBOT } as Entity, centre: [...centre] as Vec3, size });
    }
    return traceOptics(elements, [{
      entity: { id: order.shooter ?? ROBOT } as Entity, origin: [...order.from] as Vec3, direction: normalize([...order.direction] as Vec3), range, rgb: order.rgb ?? SPECTRA.white,
    }]);
  }
}

/** Where the laser comes out of R-01's head, from its eye: to its right, up and back (m, at full size). */
export const LASER_MUZZLE = { right: 0.066, up: 0.004, back: 0.036 } as const;
/** Furthest R-01 turns the laser away from where its head looks (cosine: about 100°). */
const REACH_COS = -0.17;
/** Closer than this (m), the target gives no direction: the laser fires straight ahead. */
const TOO_CLOSE = 0.15;

/**
 * The shot of R-01 towards `target` (what is at the centre of the player's view), from the side of
 * its head; `behind` when the head has its back to it. `clear`: nothing solid between two points.
 */
export function headShot(sight: { readonly eye: Vec3; readonly direction: Vec3; readonly up: Vec3 }, target: ReadVec3, scale: number,
  clear: (from: Vec3, to: Vec3) => boolean): { from: Vec3; direction: Vec3 } | 'behind' {
  const { eye, direction, up } = sight;
  const side = add(add(add(eye, cross(direction, up), LASER_MUZZLE.right * scale), up, LASER_MUZZLE.up * scale), direction, -LASER_MUZZLE.back * scale);
  // The head against a wall: the shot leaves from the eye rather than from inside the wall.
  const from = clear(eye, side) ? side : eye;
  const way = sub(target, from);
  if (length(way) < TOO_CLOSE) return { from, direction };
  const towards = normalize(way);
  return dot(towards, direction) < REACH_COS ? 'behind' : { from, direction: towards };
}
