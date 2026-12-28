import { wholeOf } from '../content/collision-bodies';
import type { Entity } from '../content/room';
import { ROBOT_MODES } from './robot-body';
import { TRACKS } from './suspension';
import type { World } from './world';

type Vec3 = [number, number, number];

/** What the robot's movement is doing, in one word (Lab diagnostics, ADR 0132). */
export type PhysicsState = 'rest' | 'drive' | 'push' | 'slide' | 'teeter' | 'tip' | 'air';

export const physicsStateLabels: Record<PhysicsState, string> = {
  rest: 'au repos', drive: 'roule', push: 'pousse', slide: 'glisse', teeter: 'en équilibre au bord', tip: 'bascule', air: 'en l’air',
};

/** One contact point of a track: where, and whether the ground carries it. */
export interface SupportPoint {
  readonly at: Vec3;
  readonly held: boolean;
}

/** A pushed block with dynamics, as the robot's current mode would push it. */
export interface BlockProbe {
  readonly id: string;
  readonly at: Vec3;
  readonly size: Vec3;
  readonly awake: boolean;
  /** Effort to start it and to keep it moving (kg-equivalent); undefined without a mass. */
  readonly start: number | undefined;
  readonly keep: number | undefined;
  /** The current mode can start it. */
  readonly movable: boolean;
}

/**
 * What the kinematic movement knows at this instant (ADR 0132): read from the world's public
 * state, never by the tick. The Lab draws it (`physicsLines`) and writes it (`physicsText`); the
 * player never imports this module.
 */
export interface PhysicsProbe {
  readonly state: PhysicsState;
  /** Front left, rear left, front right, rear right contacts of the tracks. */
  readonly supports: readonly SupportPoint[];
  readonly lost: number;
  /** Height of the robot's feet (m). */
  readonly feet: number;
  /** The point under the centre of gravity the balance looks at, at the height of that centre. */
  readonly centre: Vec3;
  readonly support: Entity | undefined;
  readonly normal: readonly [number, number, number];
  readonly sloped: boolean;
  /** Speed asked of the tracks and speed really covered (m/s, along the heading). */
  readonly wheel: number;
  readonly forward: number;
  /** Real horizontal velocity (m/s, world axes). */
  readonly velocity: readonly [number, number];
  readonly grip: number;
  readonly friction: number;
  readonly teeter: number;
  /** Push capacity of the current mode (kg-equivalent). */
  readonly capacity: number;
  readonly pushing: string | undefined;
  readonly blocks: readonly BlockProbe[];
  readonly counters: { readonly groundQueries: number; readonly blockTests: number; readonly dynamic: number; readonly awake: number };
}

/** Reads the probe. Costs four ground queries when the robot moved (the view's own, shared). */
export function probePhysics(world: World): PhysicsProbe {
  const [x, y, z] = world.player;
  const heading = world.heading;
  const fx = -Math.sin(heading);
  const fz = -Math.cos(heading);
  const profile = ROBOT_MODES[world.body.mode].drive;
  const motion = world.motion;
  const footing = world.footing;
  const samples = world.trackSamples();
  const span = TRACKS.span * world.size.scale;
  const length = TRACKS.length * world.size.scale;
  // A track over a drop hangs at full travel: that contact carries nothing.
  const point = (side: number, along: number, height: number): SupportPoint => ({
    at: [x - fz * side * span / 2 + fx * along * length / 2, height, z + fx * side * span / 2 + fz * along * length / 2],
    held: !world.airborne && height > y - TRACKS.travel * world.size.scale + 1e-6,
  });
  const supports = [point(-1, 1, samples.left.front), point(-1, -1, samples.left.rear), point(1, 1, samples.right.front), point(1, -1, samples.right.rear)];
  const vx = motion.forward * fx - motion.lateral * fz;
  const vz = motion.forward * fz + motion.lateral * fx;
  const stats = world.blockStats;
  const blocks: BlockProbe[] = [];
  for (const body of new Set(world.bodies.map(wholeOf))) {
    if (body.mechanism?.type !== 'push-block') continue;
    const state = world.blockState(body);
    if (!state) continue;
    blocks.push({
      id: body.id, at: world.position(body) as Vec3, size: body.size as Vec3, awake: state.awake,
      start: state.need?.start, keep: state.need?.keep, movable: state.need === undefined || state.need.start <= profile.push,
    });
  }
  const moving = Math.abs(motion.wheel) > 1e-4 || Math.hypot(vx, vz) > 1e-3 || Math.abs(motion.turn) > 1e-4;
  const state: PhysicsState = world.airborne ? 'air' : motion.tipping ? 'tip' : footing.teeter > 0 ? 'teeter' : motion.sliding ? 'slide'
    : footing.pushing ? 'push' : moving ? 'drive' : 'rest';
  return {
    state, supports, lost: supports.filter(support => !support.held).length, feet: y,
    centre: [x + vx * profile.lead, y + profile.cog, z + vz * profile.lead],
    support: footing.support, normal: footing.normal, sloped: footing.sloped,
    wheel: motion.wheel, forward: motion.forward, velocity: [vx, vz],
    grip: motion.grip, friction: motion.friction, teeter: footing.teeter,
    capacity: profile.push, pushing: footing.pushing?.id, blocks,
    counters: { groundQueries: world.groundQueries, blockTests: stats.tests, dynamic: stats.dynamic, awake: stats.awake },
  };
}

const HELD = [0.35, 0.9, 0.45] as const;
const LOST = [1, 0.3, 0.25] as const;
const POLYGON = [0.55, 0.8, 1] as const;
const CENTRE = [1, 0.85, 0.2] as const;
const ASKED = [0.6, 0.6, 0.65] as const;
const REAL = [0.3, 0.95, 0.95] as const;
const NORMAL = [0.75, 0.55, 1] as const;
const AWAKE = [1, 0.6, 0.15] as const;
const ASLEEP = [0.45, 0.5, 0.6] as const;

/**
 * Line segments of the probe, with a colour per vertex: the four track contacts (green carried,
 * red lost), the support polygon, the centre of gravity dropped onto it, the ground normal, the
 * speed asked of the tracks (grey) and the real one (cyan), and a mark on each block with
 * dynamics (orange awake, grey asleep; a cross when the current mode cannot start it).
 */
export function physicsLines(probe: PhysicsProbe): { positions: number[]; colors: number[] } {
  const positions: number[] = [];
  const colors: number[] = [];
  const line = (a: readonly number[], b: readonly number[], colour: readonly number[]) => {
    positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!);
    colors.push(...colour, ...colour);
  };
  const lift = 0.012;
  for (const { at, held } of probe.supports) {
    const colour = held ? HELD : LOST;
    line([at[0] - 0.03, at[1] + lift, at[2]], [at[0] + 0.03, at[1] + lift, at[2]], colour);
    line([at[0], at[1] + lift, at[2] - 0.03], [at[0], at[1] + lift, at[2] + 0.03], colour);
    line([at[0], at[1] + lift, at[2]], [at[0], at[1] + 0.08, at[2]], colour);
  }
  // Support polygon, at the robot's ground: front left → front right → rear right → rear left.
  const [fl, rl, fr, rr] = probe.supports as [SupportPoint, SupportPoint, SupportPoint, SupportPoint];
  const base = probe.feet + lift;
  const ring = [fl, fr, rr, rl];
  ring.forEach((corner, index) => {
    const next = ring[(index + 1) % 4]!;
    line([corner.at[0], base, corner.at[2]], [next.at[0], base, next.at[2]], corner.held && next.held ? POLYGON : LOST);
  });
  // Centre of gravity: a small diamond, and its plumb line down to the ground.
  const [cx, cy, cz] = probe.centre;
  line([cx - 0.03, cy, cz], [cx + 0.03, cy, cz], CENTRE);
  line([cx, cy, cz - 0.03], [cx, cy, cz + 0.03], CENTRE);
  line([cx, cy, cz], [cx, base, cz], probe.teeter > 0 ? LOST : CENTRE);
  const ox = (fl.at[0] + fr.at[0] + rl.at[0] + rr.at[0]) / 4;
  const oz = (fl.at[2] + fr.at[2] + rl.at[2] + rr.at[2]) / 4;
  if (probe.sloped) line([ox, base, oz], [ox + probe.normal[0] * 0.3, base + probe.normal[1] * 0.3, oz + probe.normal[2] * 0.3], NORMAL);
  // Asked (along the heading, from the polygon's own axis) and real velocities, 1 m/s = 30 cm.
  const ax = (fl.at[0] + fr.at[0]) / 2 - (rl.at[0] + rr.at[0]) / 2;
  const az = (fl.at[2] + fr.at[2]) / 2 - (rl.at[2] + rr.at[2]) / 2;
  const length = Math.hypot(ax, az) || 1;
  const high = base + 0.05;
  if (Math.abs(probe.wheel) > 1e-3) line([ox, high, oz], [ox + ax / length * probe.wheel * 0.3, high, oz + az / length * probe.wheel * 0.3], ASKED);
  if (Math.hypot(probe.velocity[0], probe.velocity[1]) > 1e-3) line([ox, high + 0.02, oz], [ox + probe.velocity[0] * 0.3, high + 0.02, oz + probe.velocity[1] * 0.3], REAL);
  for (const block of probe.blocks) {
    const colour = block.awake ? AWAKE : ASLEEP;
    const top = block.at[1] + block.size[1] / 2 + lift;
    const w = block.size[0] / 2 - 0.02;
    const d = block.size[2] / 2 - 0.02;
    const [bx, , bz] = block.at;
    line([bx - w, top, bz - d], [bx + w, top, bz - d], colour);
    line([bx + w, top, bz - d], [bx + w, top, bz + d], colour);
    line([bx + w, top, bz + d], [bx - w, top, bz + d], colour);
    line([bx - w, top, bz + d], [bx - w, top, bz - d], colour);
    if (!block.movable) {
      line([bx - w, top, bz - d], [bx + w, top, bz + d], LOST);
      line([bx - w, top, bz + d], [bx + w, top, bz - d], LOST);
    }
  }
  return { positions, colors };
}

/** The probe in words, one fact per line (Lab read-out; `label` names an entity). */
export function physicsText(probe: PhysicsProbe, label: (entity: Entity) => string): string {
  const number = (value: number, digits = 2) => value.toFixed(digits);
  const lines = [
    `État : ${physicsStateLabels[probe.state]}`,
    `Support : ${probe.support ? label(probe.support) : 'sol de base'}${probe.sloped ? ` · pente ${number(Math.acos(Math.min(1, probe.normal[1])) * 180 / Math.PI, 0)}°` : ''}`,
    `Appuis : ${4 - probe.lost}/4${probe.lost ? ` (${probe.lost} dans le vide)` : ''} · équilibre ${number((1 - probe.teeter) * 100, 0)} %`,
    `Vitesse demandée ${number(probe.wheel)} m/s · réelle ${number(Math.hypot(probe.velocity[0], probe.velocity[1]))} m/s`,
    `Adhérence ${number(probe.grip)} · frottement ${number(probe.friction)}`,
  ];
  if (probe.blocks.length) {
    lines.push(`Blocs dynamiques : ${probe.counters.awake} éveillé(s) sur ${probe.counters.dynamic} · poussée du mode ${number(probe.capacity, 0)} kg`);
    const pushed = probe.blocks.find(block => block.id === probe.pushing);
    if (pushed?.start !== undefined) lines.push(`Bloc poussé : démarrage ${number(pushed.start, 0)} kg · entretien ${number(pushed.keep ?? 0, 0)} kg`);
  }
  lines.push(`Requêtes de sol ${probe.counters.groundQueries} · tests de blocs ${probe.counters.blockTests}`);
  return lines.join('\n');
}
