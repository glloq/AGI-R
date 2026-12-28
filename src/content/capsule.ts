import type { Entity, Mechanism, Room } from './room';

/**
 * Workshop capsule of R-01 (v74, ADR 0148, docs/66): the crate the robot starts in, and a
 * recharge station. Pure geometry shared by the World (collisions, dock, start), the View (pose,
 * light) and the tests. The reference model (prototypes/capsule-atelier-v4) is drawn in metres,
 * 1.14 wide, 0.90 high, 1.20 deep, bottom at y = 0, exit towards +Z; an entity of another size
 * stretches it on each axis. A quarter turn (`yaw`) turns the exit like any kit model.
 */
export type CapsuleMechanism = Extract<Mechanism, { type: 'capsule' }>;
type Vec3 = [number, number, number];
type Box = { position: Vec3; size: Vec3 };

/** The reference envelope (m). */
export const CAPSULE_REFERENCE = { width: 1.14, height: 0.9, depth: 1.2, hinge: 0.78, floor: 0.15 } as const;
/**
 * Default size of a placed capsule (lot CA-4, greg 2026-12-13: a third smaller, R-01 barely fits):
 * the reference at 50 % wide and deep, 53 % high. Inside, 48 cm wide for the 41 cm of the tracks,
 * 52.5 cm deep for the 49 cm of the compact tank (gripper to back), and 33.6 cm from the raised
 * floor to the closed lid for the 32 cm of the folded head looking down.
 */
export const CAPSULE_SIZE: Vec3 = [0.57, 0.48, 0.6];

/** Pose of the moving parts: lift of the lid (m, reference), lid and facade angles (degrees). */
export interface CapsulePose {
  readonly lift: number;
  readonly angle: number;
  readonly flap: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Pose of a capsule opening `progress` (0 closed, 1 open). `facade`: only the front panel turns
 * up (100°). `full`: the lid rises (48 cm), turns back (68°) while the facade folds (55°).
 */
export function capsulePose(opening: CapsuleMechanism['opening'], progress: number): CapsulePose {
  const t = clamp(progress, 0, 1);
  if (opening === 'facade') return { lift: 0, angle: 0, flap: 100 * ease(t) };
  return {
    lift: 0.48 * ease(clamp(t / 0.65, 0, 1)),
    angle: 68 * ease(clamp((t - 0.12) / 0.88, 0, 1)),
    flap: 55 * ease(clamp((t - 0.08) / 0.76, 0, 1)),
  };
}

/** Quarter turns of the capsule (its exit: 0 +Z, 1 +X, 2 −Z, 3 −X). */
const turns = (entity: Pick<Entity, 'yaw'>) => ((entity.yaw ?? 0) % 4 + 4) % 4;

/** Stretch of the reference on each local axis (width, height, depth). */
export function capsuleScale(entity: Pick<Entity, 'size' | 'yaw'>): Vec3 {
  const [w, h, d] = entity.size;
  const [width, depth] = turns(entity) % 2 ? [d, w] : [w, d];
  return [width / CAPSULE_REFERENCE.width, h / CAPSULE_REFERENCE.height, depth / CAPSULE_REFERENCE.depth];
}

/** A point of the reference model (bottom at y = 0) in the world. */
export function capsuleToWorld(entity: Pick<Entity, 'size' | 'yaw' | 'position'>, point: readonly number[]): Vec3 {
  const [sx, sy, sz] = capsuleScale(entity);
  const x = point[0]! * sx;
  const z = point[2]! * sz;
  const [cx, cy, cz] = entity.position;
  // Three.js turn about Y by q quarter turns: (x, z) → (x cos + z sin, −x sin + z cos).
  const q = turns(entity);
  const [wx, wz] = q === 0 ? [x, z] : q === 1 ? [z, -x] : q === 2 ? [-x, -z] : [-z, x];
  return [cx + wx, cy - entity.size[1] / 2 + point[1]! * sy, cz + wz];
}

/** A world point in the reference model (inverse of `capsuleToWorld`). */
export function capsuleFromWorld(entity: Pick<Entity, 'size' | 'yaw' | 'position'>, point: readonly number[]): Vec3 {
  const [sx, sy, sz] = capsuleScale(entity);
  const dx = point[0]! - entity.position[0];
  const dz = point[2]! - entity.position[2];
  const q = turns(entity);
  const [x, z] = q === 0 ? [dx, dz] : q === 1 ? [-dz, dx] : q === 2 ? [-dx, -dz] : [dz, -dx];
  return [x / sx, (point[1]! - entity.position[1] + entity.size[1] / 2) / sy, z / sz];
}

/** Heading of R-01 driving out of the capsule (the world's convention: 0 towards −Z). */
export function capsuleExitHeading(entity: Pick<Entity, 'yaw'>) {
  // Exit +Z at yaw 0, i.e. heading π; each quarter turn takes +Z to +X, heading −π/2 (lot CX-1:
  // it was turned the other way, and R-01 faced the back of a capsule turned an odd quarter).
  const heading = Math.PI + turns(entity) * Math.PI / 2;
  return Math.atan2(Math.sin(heading), Math.cos(heading));
}

/** A box of the reference model (centre, size) in the world, as an axis-aligned box. */
function worldBox(entity: Pick<Entity, 'size' | 'yaw' | 'position'>, centre: Vec3, size: Vec3): Box {
  const [sx, sy, sz] = capsuleScale(entity);
  const scaled: Vec3 = [size[0] * sx, size[1] * sy, size[2] * sz];
  return { position: capsuleToWorld(entity, centre), size: turns(entity) % 2 ? [scaled[2], scaled[1], scaled[0]] : scaled };
}

/** The way a slope rising towards −Z of the model rises in the world. */
function slopeOf(entity: Pick<Entity, 'yaw'>): NonNullable<Entity['slope']> {
  return (['-z', '-x', '+z', '+x'] as const)[turns(entity)]!;
}

/** Bodies set aside when the capsule is open (a door's travel, content/door-swing.ts). */
export const CAPSULE_AWAY = 50;

/**
 * Collision bodies of a capsule: the two sides, the back, the raised floor and its ramp, the lid
 * and the facade. The parts that open (the facade, and the lid of a capsule that opens fully)
 * are bodies of a sliding door sent away while the capsule's output (open) is on: they keep the
 * capsule's id, like the two states of a hinged door.
 */
export function capsuleBodies(entity: Entity): Entity[] {
  const mechanism = entity.mechanism;
  if (mechanism?.type !== 'capsule') return [entity];
  const { mechanism: _mechanism, colliders: _colliders, ...rest } = entity;
  void _mechanism;
  void _colliders;
  const fixed = (centre: Vec3, size: Vec3, extra: Partial<Entity> = {}): Entity => ({ ...rest, ...worldBox(entity, centre, size), solid: true, ...extra });
  const opens = (centre: Vec3, size: Vec3): Entity => ({
    ...rest, ...worldBox(entity, centre, size), solid: true, mechanism: { type: 'door', travel: [0, CAPSULE_AWAY, 0] },
  });
  const { hinge, floor } = CAPSULE_REFERENCE;
  const bodies = [
    fixed([-0.525, hinge / 2, 0], [0.09, hinge, 1.2]),
    fixed([0.525, hinge / 2, 0], [0.09, hinge, 1.2]),
    fixed([0, hinge / 2, -0.55], [0.96, hinge, 0.1]),
    fixed([0, floor / 2, -0.17], [0.96, floor, 0.66]),
    // The ramp from the floor down to the ground, inside the envelope (31 %).
    fixed([0, floor / 2, 0.38], [0.96, floor, 0.44], { solid: false, shape: 'ramp', slope: slopeOf(entity) }),
    opens([0, 0.39, 0.575], [0.96, hinge, 0.05]),
  ];
  const lid: [Vec3, Vec3] = [[0, (hinge + CAPSULE_REFERENCE.height) / 2, 0], [CAPSULE_REFERENCE.width, CAPSULE_REFERENCE.height - hinge, 1.2]];
  bodies.push(mechanism.opening === 'full' ? opens(...lid) : fixed(...lid));
  return bodies;
}

/**
 * Where R-01 stands docked: on the floor, between the two contacts (reference coordinates). Its
 * centre sits a little behind the middle of the inside (CA-4): the tank reaches 28 cm forwards
 * (folded head, gripper) and 21 cm back, so the smaller capsule keeps 1.5 cm at each end.
 */
export const CAPSULE_DOCK: Vec3 = [0, CAPSULE_REFERENCE.floor, -0.045];
/** How far from the dock R-01's centre may be for both contacts to touch (reference, x and z). */
const DOCK_TOLERANCE = { x: 0.12, z: 0.16 } as const;

/** The dock in the world (R-01's feet). */
export const capsuleDock = (entity: Entity) => capsuleToWorld(entity, CAPSULE_DOCK);

/** Whether R-01 at `player` (feet) stands on both contacts of the capsule. */
export function onCapsuleContacts(entity: Entity, player: readonly number[]) {
  const [x, y, z] = capsuleFromWorld(entity, player);
  const [, sy] = capsuleScale(entity);
  return Math.abs(x - CAPSULE_DOCK[0]) <= DOCK_TOLERANCE.x && Math.abs(z - CAPSULE_DOCK[2]) <= DOCK_TOLERANCE.z &&
    Math.abs((y - CAPSULE_DOCK[1]) * sy) <= 0.03;
}

/** Whether R-01 at `player` (feet) is inside the capsule (not out yet): its footprint, below its top, so never on the storey above. */
export function insideCapsule(entity: Entity, player: readonly number[], margin = 0) {
  const [x, y, z] = capsuleFromWorld(entity, player);
  return y >= -margin && y < CAPSULE_REFERENCE.height && Math.abs(x) <= CAPSULE_REFERENCE.width / 2 + margin && Math.abs(z) <= CAPSULE_REFERENCE.depth / 2 + margin;
}

/** The camera of the start: in front of the facade, a little above, looking at the capsule. */
export function capsuleIntroCamera(entity: Entity): { position: Vec3; target: Vec3 } {
  return { position: capsuleToWorld(entity, [0.35, 1.05, 2.6]), target: capsuleToWorld(entity, [0, 0.4, 0]) };
}

/** The soft light of an open capsule: from the lamp of its back wall, at the mouth (reference coordinates). */
export const CAPSULE_LAMP: Vec3 = [0, 0.6, 0.32];

/** How long a start capsule open only at the front takes to light up, once its door is open (s). */
export const CAPSULE_LIGHTING = 2;
/** Share of the lighting run taken by the first pulse, and how far it rises and falls back. */
const PULSE = { share: 0.3, high: 0.7, low: 0.1 } as const;

/**
 * Power (0 to 1) of the capsule's lamp, `run` (0 to 1) after its door opened (greg, 2026-12-22):
 * one pulse, like a tube that catches, then a slow rise to its full power.
 */
export function capsuleLampLevel(run: number) {
  const t = clamp(run, 0, 1);
  if (t < PULSE.share / 2) return PULSE.high * ease(t / (PULSE.share / 2));
  if (t < PULSE.share) return PULSE.high + (PULSE.low - PULSE.high) * ease(t / (PULSE.share / 2) - 1);
  return PULSE.low + (1 - PULSE.low) * ease((t - PULSE.share) / (1 - PULSE.share));
}

/** Energy moved from the reserve to R-01 in `seconds` (never more than missing or held). */
export function capsuleTransfer(capacity: number, charge: number, reserve: number, rechargeSeconds: number, seconds: number) {
  if (!(capacity > 0) || !(seconds > 0) || !(rechargeSeconds > 0)) return 0;
  return Math.max(0, Math.min(capacity - charge, reserve, capacity * seconds / rechargeSeconds));
}

/** Full recharges a reserve still holds for a battery of `capacity`. */
export const capsuleRecharges = (reserve: number, capacity: number) => (capacity > 0 ? Math.floor(reserve / capacity + 1e-9) : 0);

/**
 * R-01's usual battery: the maps of the repository, a capsule placed in a level that had none, the
 * defaults of the robot settings. Sized for a play that rolls more than half the time, a quarter of it
 * in boost (greg, 2026-12-25): at least 15 min as a humanoid with its hands out and its lamp lit,
 * two to three times that as the tall tank (`tests/robot-autonomy.test.ts`).
 */
export const CAPSULE_BATTERY: NonNullable<Room['battery']> = { capacity: 1200, perMetre: 0.3, perRadian: 0.05, lampPerSecond: 0.03, perAction: 0.5, idlePerSecond: 0.06 };

const hasCapsule = (room: Pick<Room, 'entities'>) => room.entities.some(entity => entity.mechanism?.type === 'capsule');

/**
 * A capsule placed in a level without battery gives R-01 one (greg, 2026-12-09): a capsule exists
 * to recharge it. Only when the edit brings the level its first capsule, so that an author who
 * then removes the battery keeps the level as set.
 */
export function withCapsuleBattery<R extends Pick<Room, 'entities' | 'battery'>>(previous: Pick<Room, 'entities'> | undefined, next: R): R {
  if (next.battery || !hasCapsule(next) || (previous && hasCapsule(previous))) return next;
  return { ...next, battery: { ...CAPSULE_BATTERY } };
}
