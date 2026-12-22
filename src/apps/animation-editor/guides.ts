import { legBlock, type SolidLike } from '../../content/animation/robot-route-check';
import type { CameraPose } from '../../runtime/animation/engine';
import type { AnimationClip, AnimationCamera, AnimationTrack } from '../../content/animation/schema';
import type { Entity } from '../../content/room';
import { trackValueAt } from '../../runtime/animation/compile';
import { clampAim, HEAD } from '../../runtime/robot-body';
import { headSight } from '../../runtime/head-sight';
import { robotDimensions } from '../../runtime/robot';
import type { Aid } from './workbench';

/**
 * Helper lines of the mode « Animer », drawn by the edit view only (never in the game, never in
 * an export): paths of the moves, pivots and axes of the rotations, ghost poses at the keys of
 * the active track, virtual cameras, and the stand-in robot of a cinematic. Plain segments in
 * room coordinates: the view draws them all in one call.
 */
export interface Guide { readonly points: number[]; readonly color: readonly [number, number, number] }

const COLOURS = {
  path: [1, 0.72, 0.3], key: [1, 0.92, 0.6], ghost: [0.55, 0.8, 1], x: [1, 0.35, 0.3], y: [0.45, 0.9, 0.4], z: [0.35, 0.6, 1],
  camera: [0.4, 0.75, 0.9], film: [0.75, 0.93, 1], held: [1, 0.62, 0.15], looking: [1, 0.85, 0.3], robot: [0.9, 0.5, 0.6], route: [0.95, 0.45, 0.85], sight: [0.55, 0.95, 0.85], reach: [0.45, 0.9, 0.45], far: [1, 0.3, 0.25],
} as const satisfies Record<string, readonly [number, number, number]>;

const segment = (points: number[], a: readonly number[], b: readonly number[]) => { points.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!); };
const add = (a: readonly number[], b: readonly number[]) => [a[0]! + b[0]!, a[1]! + b[1]!, a[2]! + b[2]!];

function cross(points: number[], at: readonly number[], size: number) {
  segment(points, [at[0]! - size, at[1]!, at[2]!], [at[0]! + size, at[1]!, at[2]!]);
  segment(points, [at[0]!, at[1]! - size, at[2]!], [at[0]!, at[1]! + size, at[2]!]);
  segment(points, [at[0]!, at[1]!, at[2]! - size], [at[0]!, at[1]!, at[2]! + size]);
}

function box(points: number[], centre: readonly number[], size: readonly number[]) {
  const corner = (index: number) => [0, 1, 2].map(axis => centre[axis]! + (index >> axis & 1 ? 0.5 : -0.5) * size[axis]!);
  for (let index = 0; index < 8; index++) {
    for (let axis = 0; axis < 3; axis++) if (!(index >> axis & 1)) segment(points, corner(index), corner(index | 1 << axis));
  }
}

const SAMPLES = 24;
const GHOSTS = 8;

/** Path of a moving track for one entity: the sampled curve, and a small cross at each key. */
function path(track: Extract<AnimationTrack, { type: 'keys' }>, entity: Entity, lines: number[], marks: number[]) {
  const first = track.keys[0]!.t;
  const last = track.keys[track.keys.length - 1]!.t;
  if (last > first) {
    let previous: number[] | undefined;
    for (let index = 0; index <= SAMPLES; index++) {
      const value = trackValueAt(track, first + (last - first) * index / SAMPLES);
      const here = add(entity.position, value as readonly number[]);
      if (previous) segment(lines, previous, here);
      previous = here;
    }
  }
  for (const key of track.keys) cross(marks, add(entity.position, key.v as readonly number[]), 0.05);
}

/** The moving camera of the open animation (docs/144): its picture now, its path and its keys. */
export interface Film { readonly now: CameraPose; readonly path: readonly (readonly number[])[]; readonly keys: readonly (CameraPose & { readonly t: number })[]; readonly held: boolean }

/** A camera as a small pyramid opening towards what it looks at (its top marked), and a line to its target. */
function camera(points: number[], view: Pick<AnimationCamera, 'position' | 'fov' | 'roll'>, target: readonly number[], depth = 0.35, line = true) {
  const from = view.position;
  const forward = [target[0]! - from[0], target[1]! - from[1], target[2]! - from[2]];
  const length = Math.hypot(forward[0]!, forward[1]!, forward[2]!) || 1;
  const f = forward.map(value => value / length);
  // A right and an up vector for the pyramid base (the roll leans both).
  const flat = Math.hypot(f[0]!, f[2]!);
  const side = flat > 1e-4 ? [-f[2]! / flat, 0, f[0]! / flat] : [1, 0, 0];
  const top = [side[1]! * f[2]! - side[2]! * f[1]!, side[2]! * f[0]! - side[0]! * f[2]!, side[0]! * f[1]! - side[1]! * f[0]!];
  const [cos, sin] = [Math.cos(view.roll * Math.PI / 180), Math.sin(view.roll * Math.PI / 180)];
  const right = side.map((value, axis) => value * cos + top[axis]! * sin);
  const up = top.map((value, axis) => value * cos - side[axis]! * sin);
  const half = Math.tan(view.fov * Math.PI / 360) * depth;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => [0, 1, 2].map(axis => from[axis]! + f[axis]! * depth + right[axis]! * half * 1.6 * sx! + up[axis]! * half * sy!));
  corners.forEach((corner, index) => {
    segment(points, from, corner);
    segment(points, corner, corners[(index + 1) % 4]!);
  });
  // The top of the picture, as a roof over the pyramid.
  const roof = [0, 1, 2].map(axis => (corners[2]![axis]! + corners[3]![axis]!) / 2 + up[axis]! * half * 0.6);
  segment(points, corners[2]!, roof);
  segment(points, corners[3]!, roof);
  if (line) segment(points, from, target);
}

export interface GuideInput {
  /** The open animation's own camera, when it is not the one looked through. */
  readonly film?: Film | undefined;
  readonly clip: AnimationClip | undefined;
  readonly activeTrack: string | undefined;
  readonly cameras: readonly AnimationCamera[];
  readonly looking: string | undefined;
  entity(id: string): Entity | undefined;
  /** Where the preview shows an entity or the robot now (a camera that follows it). */
  locate(id: string): readonly number[] | undefined;
  readonly robot: { readonly position: readonly number[]; readonly heading: number } | undefined;
  aid(name: Aid): boolean;
  /** Where the editor's own camera stands: a virtual camera at that very place would only frame the whole view. */
  readonly eye: readonly number[] | undefined;
  /** Where R-01 is supposed to start (`robotStartOf`): the first leg of its route leaves from there. */
  readonly robotStart?: readonly number[];
  /** Its heading there (degrees, as « Se tourner »). */
  readonly robotHeading?: number;
  /** Its size in the level (`robotScale`). */
  readonly robotScale?: number;
  /** A destination or a heading being dragged in the view: drawn so, not yet written. */
  readonly routeDraft?: RouteDraft | undefined;
  /** The fixed solids a route may cross (`roomObstacles`): a leg through one is drawn red from where R-01 meets it. */
  readonly routeObstacles?: readonly SolidLike[] | undefined;
}

/** Height of the robot's guides above the floor (the stand-in ring and the route). */
const FLOOR = 0.03;

/** A destination (`to`, X and Z), a heading (`heading`, degrees) or a look (`aim`: yaw, pitch in degrees) of a robot action being set. */
export interface RouteDraft { readonly index: number; readonly to?: readonly [number, number]; readonly heading?: number; readonly aim?: readonly [number, number] }

/** Length of a line of sight drawn from R-01's eye (m). */
export const SIGHT_REACH = 1.5;

/** Length of a heading arrow on the floor (m). */
export const HEADING_REACH = 0.6;

/** A mark of R-01's route: a destination, a heading or a look, taken where the robot stands then. */
export type RouteMark =
  | { readonly kind: 'goto'; readonly index: number; readonly at: readonly [number, number] }
  | { readonly kind: 'turn'; readonly index: number; readonly at: readonly [number, number]; readonly heading: number; readonly tip: readonly [number, number] }
  | {
    readonly kind: 'look'; readonly index: number; readonly at: readonly [number, number];
    /** The body's heading then (degrees): the look turns the head from it. */
    readonly heading: number;
    /** The head's aim as the robot takes it (degrees, within the neck's travel). */
    readonly aim: readonly [number, number];
    /** The neck's height then above its rest (m), after the « Tête » actions before it. */
    readonly head: number;
    readonly eye: readonly [number, number, number];
    readonly sight: readonly [number, number, number];
  }
  /** « Actionner »: from where the robot stands, its eye and the object; `on` when a destination is the object itself. */
  | { readonly kind: 'interact'; readonly index: number; readonly at: readonly [number, number]; readonly entity: string; readonly eye: readonly [number, number, number]; readonly on: boolean };

/**
 * The marks of R-01's route in a robot track (docs/39 § 10.3), in the track's order: each
 * « Aller à » destination; each « Se tourner » where the robot stands at that point of the route
 * (the last destination before it, else the start), with the tip of its arrow; each « Regarder »
 * from the robot's eye (the neck as the « Tête » actions before it left it), along the body's
 * heading then turned by the look.
 * The heading follows the game: 0° faces −Z, 90° faces −X; the robot starts facing `startHeading`
 * (the clip's supposed start, 0° by default), as the preview's stand-in, and faces its way along each leg. A draft replaces the value of its action.
 */
export function routeMarks(start: readonly number[], track: Extract<AnimationTrack, { type: 'robot' }>, draft?: RouteDraft, startHeading = 0, scale = 1): RouteMark[] {
  const marks: RouteMark[] = [];
  let here: readonly [number, number] = [start[0]!, start[2]!];
  let facing = startHeading;
  let head = 0;
  let destination: readonly [number, number] | undefined;
  for (const [index, action] of track.actions.entries()) {
    const drafted = draft?.index === index ? draft : undefined;
    if (action.do === 'interact') {
      marks.push({ kind: 'interact', index, at: here, entity: action.entity, eye: [here[0], start[1]! + (robotDimensions.eyeHeight + head) * scale, here[1]], on: destination !== undefined && destination === here });
    } else if (action.do === 'goto') {
      const to = drafted?.to ?? action.to;
      destination = to;
      if (Math.hypot(to[0] - here[0], to[1] - here[1]) >= 0.1) facing = Math.atan2(-(to[0] - here[0]), -(to[1] - here[1])) * 180 / Math.PI;
      here = to;
      marks.push({ kind: 'goto', index, at: here });
    } else if (action.do === 'turn') {
      const heading = drafted?.heading ?? action.heading;
      const radians = heading * Math.PI / 180;
      facing = heading;
      marks.push({ kind: 'turn', index, at: here, heading, tip: [here[0] - Math.sin(radians) * HEADING_REACH, here[1] - Math.cos(radians) * HEADING_REACH] });
    } else if (action.do === 'head') {
      // As the world moves it, a step at a time within the neck's range (a ceiling is not checked).
      head = Math.round(Math.max(HEAD.min, Math.min(HEAD.max, head + (action.direction === 'up' ? 1 : -1) * action.steps * HEAD.step)) * 1000) / 1000;
    } else if (action.do === 'look') {
      const [yaw, pitch] = drafted?.aim ?? [action.yaw, action.pitch];
      // As the world takes it: within the neck's travel.
      const aim = clampAim([yaw * Math.PI / 180, pitch * Math.PI / 180, 0]);
      const { eye, direction } = headSight([here[0], start[1]!, here[1]], facing * Math.PI / 180, head, aim, 0, scale);
      marks.push({
        kind: 'look', index, at: here, heading: facing, head,
        aim: [Math.round(aim[0] * 180 / Math.PI * 10) / 10, Math.round(aim[1] * 180 / Math.PI * 10) / 10],
        eye, sight: [eye[0] + direction[0] * SIGHT_REACH, eye[1] + direction[1] * SIGHT_REACH, eye[2] + direction[2] * SIGHT_REACH],
      });
    }
  }
  return marks;
}

/**
 * The route of R-01 in the open animation: from where it starts, a line to each « Aller à »
 * destination — the straight line the stand-in follows in the preview, not the real path, which
 * « Tester » shows — a post at each destination, an arrow for each « Se tourner », and a line of
 * sight for each « Regarder ».
 */
function route(lines: { route: number[]; sight: number[]; reach: number[]; far: number[] }, marks: readonly RouteMark[], start: readonly number[], entity: (id: string) => Entity | undefined, obstacles: readonly SolidLike[] = [], scale = 1) {
  const points = lines.route;
  const sight = lines.sight;
  let from: readonly number[] = [start[0]!, FLOOR, start[2]!];
  for (const mark of marks) {
    const [x, z] = mark.at;
    if (mark.kind === 'interact') {
      // From the eye to the object: green within the arm's reach (or on a destination on the object), red beyond.
      const target = entity(mark.entity);
      if (!target) continue;
      const near = (Math.abs(target.position[0] - x) <= 0.006 && Math.abs(target.position[2] - z) <= 0.006 && mark.on)
        || Math.hypot(target.position[0] - mark.eye[0], target.position[1] - mark.eye[1], target.position[2] - mark.eye[2]) <= robotDimensions.reach * scale + 1e-6;
      segment(near ? lines.reach : lines.far, mark.eye, target.position);
      continue;
    }
    if (mark.kind === 'look') {
      // The line of sight, and a small cross where it ends.
      segment(sight, mark.eye, mark.sight);
      cross(sight, mark.sight, 0.05);
      continue;
    }
    if (mark.kind === 'goto') {
      const to = [x, FLOOR, z];
      // Straight through a fixed solid (the game drives straight): red from where R-01 meets it, and a cross there.
      const block = obstacles.length ? legBlock([from[0]!, from[2]!], [x, z], obstacles, robotDimensions.radius * scale) : undefined;
      if (block) {
        const at = [block.at[0], FLOOR, block.at[1]];
        segment(points, from, at);
        segment(lines.far, at, to);
        cross(lines.far, at, 0.08);
      } else segment(points, from, to);
      segment(points, to, [x, 0.45, z]);
      segment(points, [x - 0.08, FLOOR, z - 0.08], [x + 0.08, FLOOR, z + 0.08]);
      segment(points, [x - 0.08, FLOOR, z + 0.08], [x + 0.08, FLOOR, z - 0.08]);
      from = to;
      continue;
    }
    // An arrow on the floor, its head two strokes back from the tip.
    const [tx, tz] = mark.tip;
    const radians = mark.heading * Math.PI / 180;
    const back = [Math.sin(radians) * 0.15, Math.cos(radians) * 0.15];
    const side = [Math.cos(radians) * 0.09, -Math.sin(radians) * 0.09];
    segment(points, [x, FLOOR, z], [tx, FLOOR, tz]);
    segment(points, [tx, FLOOR, tz], [tx + back[0]! + side[0]!, FLOOR, tz + back[1]! + side[1]!]);
    segment(points, [tx, FLOOR, tz], [tx + back[0]! - side[0]!, FLOOR, tz + back[1]! - side[1]!]);
  }
}

export function buildGuides(input: GuideInput): Guide[] {
  const lines = { path: [] as number[], key: [] as number[], ghost: [] as number[], x: [] as number[], y: [] as number[], z: [] as number[], camera: [] as number[], film: [] as number[], held: [] as number[], looking: [] as number[], robot: [] as number[], route: [] as number[], sight: [] as number[], reach: [] as number[], far: [] as number[] };
  for (const track of input.clip?.tracks ?? []) {
    if ((track.type !== 'keys' && track.type !== 'behaviour') || !track.enabled) continue;
    for (const id of track.targets) {
      const entity = input.entity(id);
      if (!entity) continue;
      if (track.type === 'keys' && track.property === 'motion.offset') {
        if (input.aid('paths')) path(track, entity, lines.path, lines.key);
        if (input.aid('ghosts') && track.id === input.activeTrack) {
          const step = Math.max(1, Math.ceil(track.keys.length / GHOSTS));
          for (let index = 0; index < track.keys.length; index += step) box(lines.ghost, add(entity.position, track.keys[index]!.v as readonly number[]), entity.size);
        }
      }
      if (input.aid('pivots') && (track.property === 'transform.rotation' || track.property === 'transform.scale')) {
        const at = add(entity.position, track.pivot ?? [0, 0, 0]);
        const reach = Math.max(0.15, Math.max(...entity.size) * 0.6);
        segment(lines.x, [at[0]! - reach, at[1]!, at[2]!], [at[0]! + reach, at[1]!, at[2]!]);
        segment(lines.y, [at[0]!, at[1]! - reach, at[2]!], [at[0]!, at[1]! + reach, at[2]!]);
        segment(lines.z, [at[0]!, at[1]!, at[2]! - reach], [at[0]!, at[1]!, at[2]! + reach]);
      }
    }
  }
  if (input.aid('cameras')) {
    // The cameras of the open animation are drawn where it takes them, not where they rest.
    const filming = new Set(input.film ? input.clip?.tracks.flatMap(track => (track.type === 'camera' ? track.shots.map(shot => shot.camera) : [])) : []);
    for (const view of input.cameras) {
      if (filming.has(view.id)) continue;
      if (view.id === input.looking || (input.eye && Math.hypot(view.position[0] - input.eye[0]!, view.position[1] - input.eye[1]!, view.position[2] - input.eye[2]!) < 0.6)) continue;
      const target = (view.follow !== undefined ? input.locate(view.follow) : undefined) ?? view.target;
      camera(lines.camera, view, target);
    }
  }
  if (input.film) {
    const { now, path: way, keys, held } = input.film;
    for (let index = 1; index < way.length; index++) segment(lines.looking, way[index - 1]!, way[index]!);
    for (const key of keys) camera(lines.camera, key, key.target, 0.16, false);
    camera(held ? lines.held : lines.film, now, now.target, 0.4);
  }
  const robotTrack = input.clip?.tracks.find((track): track is Extract<AnimationTrack, { type: 'robot' }> => track.type === 'robot');
  if (input.aid('paths') && input.robotStart && robotTrack?.enabled) route(lines, routeMarks(input.robotStart, robotTrack, input.routeDraft, input.robotHeading, input.robotScale), input.robotStart, input.entity, input.routeObstacles, input.robotScale);
  if (input.robot && robotTrack) {
    // Stand-in robot of the preview: a ring on the floor and where it heads.
    const { position, heading } = input.robot;
    const radius = 0.22 * (input.robotScale ?? 1);
    for (let index = 0; index < 12; index++) {
      const a = index / 12 * Math.PI * 2;
      const b = (index + 1) / 12 * Math.PI * 2;
      segment(lines.robot, [position[0]! + Math.cos(a) * radius, FLOOR, position[2]! + Math.sin(a) * radius], [position[0]! + Math.cos(b) * radius, FLOOR, position[2]! + Math.sin(b) * radius]);
    }
    segment(lines.robot, [position[0]!, FLOOR, position[2]!], [position[0]! - Math.sin(heading) * radius * 2, FLOOR, position[2]! - Math.cos(heading) * radius * 2]);
  }
  return (Object.keys(lines) as (keyof typeof lines)[]).filter(name => lines[name].length).map(name => ({ points: lines[name], color: COLOURS[name] }));
}
