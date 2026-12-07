import { ANIMATION_LIMITS, type AnimationClip, type AnimationTrack, type RobotAction } from './schema';
import { addTrack, trackId } from './edit';
import { legBlock, type RouteBody, type SolidLike } from './robot-route-check';

/**
 * « Enregistrer le trajet » (docs/39 § 10.3): R-01 driven by hand while the level is tested, read
 * from the real simulation a few times a second, becomes « Aller à » and « Se tourner » actions of
 * the open animation. The way is the one the robot really took, collisions included; it is thinned
 * to a few destinations, and each straight leg kept is clear of fixed solids by the same rule as
 * « Trajet barré ». Pure: samples in, a clip out, no DOM.
 *
 * In the game an « Aller à » holds the clip until R-01 is there (a gate): the time spent driving is
 * not clip time. The actions are timed by the time R-01 stood still before them, so the clip waits
 * as long as the author waited.
 */

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;

/** One reading of the simulation: its time (s), where R-01 is on the floor, its heading (radians, as `World.heading`). */
export interface DriveSample {
  readonly t: number;
  readonly x: number;
  readonly z: number;
  readonly heading: number;
}

/** Between two readings, R-01 moved if it went further than this (m): below, it stood still. */
export const STILL = 0.02;
/** A destination kept is at most this far (m) from the way driven, at first. */
export const TOLERANCE = 0.12;
/** Two actions of a run, apart in clip time (s): an « Aller à » holds the clip, the next one comes as it arrives. */
export const SPACING = 0.05;
/** A last heading that differs this much (°) from the way R-01 arrived becomes a « Se tourner ». */
export const TURN_MIN = 12;
/** Readings kept at most (10 a second: 10 minutes). */
export const MAX_SAMPLES = 6000;
/** A leg's straight line is checked a little inside the body: the robot drove it, touching a wall. */
const GRAZE = 0.04;

export interface Recorded {
  /** Clip time of the first action and of the last one, from 0 (where the recording starts). */
  readonly actions: readonly RobotAction[];
  /** Metres driven, seconds of simulation recorded. */
  readonly metres: number;
  readonly seconds: number;
  /** The tolerance (m) used: raised when the way had to fit in fewer actions. */
  readonly tolerance: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const degrees = (radians: number) => Math.round(wrap(radians) * 180 / Math.PI);

/** Readings in time order, finite, the times increasing; a time going back (the level restarted) starts again from there. */
export function cleanSamples(samples: readonly DriveSample[]): DriveSample[] {
  let kept: DriveSample[] = [];
  for (const sample of samples) {
    if (![sample.t, sample.x, sample.z, sample.heading].every(Number.isFinite)) continue;
    const last = kept.at(-1);
    if (last && sample.t < last.t - 1e-9) kept = [];
    else if (last && sample.t <= last.t + 1e-9) continue;
    kept.push(sample);
  }
  return kept.slice(-MAX_SAMPLES);
}

/** Distance from p to the segment a–b. */
function deviation(p: DriveSample, a: DriveSample, b: DriveSample): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = dx * dx + dz * dz;
  const along = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / length)) : 0;
  return Math.hypot(p.x - (a.x + dx * along), p.z - (a.z + dz * along));
}

/**
 * The points kept of one run (Douglas–Peucker): a point is kept where the way bends more than
 * `tolerance`, or where the straight line between the kept points would meet a fixed solid.
 */
function thin(run: readonly DriveSample[], tolerance: number, obstacles: readonly SolidLike[], radius: number): DriveSample[] {
  const keep = new Set([0, run.length - 1]);
  const stack: [number, number][] = [[0, run.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop()!;
    if (hi - lo < 2) continue;
    let worst = -1;
    let far = -1;
    for (let index = lo + 1; index < hi; index++) {
      const d = deviation(run[index]!, run[lo]!, run[hi]!);
      if (d > far) { far = d; worst = index; }
    }
    const blocked = far <= tolerance && obstacles.length > 0
      && legBlock([run[lo]!.x, run[lo]!.z], [run[hi]!.x, run[hi]!.z], obstacles, radius) !== undefined;
    if (far > tolerance || blocked) {
      const split = far > tolerance || far > 1e-6 ? worst : (lo + hi) >> 1;
      keep.add(split);
      stack.push([lo, split], [split, hi]);
    }
  }
  return [...keep].sort((a, b) => a - b).map(index => run[index]!);
}

/**
 * The actions of a recording, timed from 0: an « Aller à » to where R-01 is first (when `from`,
 * where the track has it at that instant, is further than the arrival distance of the game), then
 * the thinned way of each run, then a « Se tourner » if R-01 ended facing elsewhere than it arrived.
 * Fits in `limit` actions by raising the tolerance; refused with a reason otherwise.
 */
export function recordedActions(samples: readonly DriveSample[], from: readonly [number, number], obstacles: readonly SolidLike[], body: RouteBody, limit: number): Recorded | string {
  const readings = cleanSamples(samples);
  if (readings.length < 2) return 'Trop court : pilotez R-01 un moment pendant l’enregistrement.';
  const first = readings[0]!;
  const last = readings.at(-1)!;
  // Runs of readings where R-01 moved, with the time it stood still before each.
  const runs: { readonly points: DriveSample[]; readonly still: number }[] = [];
  let still = 0;
  let metres = 0;
  let current: DriveSample[] | undefined;
  /** The last reading R-01 moved to. */
  let stopped = 0;
  for (let index = 1; index < readings.length; index++) {
    const a = readings[index - 1]!;
    const b = readings[index]!;
    const step = Math.hypot(b.x - a.x, b.z - a.z);
    if (step > STILL) {
      metres += step;
      if (!current) {
        current = [a];
        runs.push({ points: current, still });
        still = 0;
      }
      current.push(b);
      stopped = index;
    } else {
      current = undefined;
      still += b.t - a.t;
    }
  }
  const turned = Math.abs(degrees(last.heading - first.heading)) >= TURN_MIN;
  // After the last move: how long R-01 stood before it began to turn (2° and more).
  const rest = readings[stopped]!;
  const turning = readings.findIndex((reading, index) => index > stopped && Math.abs(degrees(reading.heading - rest.heading)) >= 2);
  const beforeTurn = turning > 0 ? readings[turning - 1]!.t - rest.t : 0;
  if (!runs.length && !turned) return 'R-01 n’a pas bougé pendant l’enregistrement.';
  const lead = Math.hypot(first.x - from[0], first.z - from[1]) >= 0.1;
  for (let tolerance = TOLERANCE; tolerance <= TOLERANCE * 16 + 1e-9; tolerance *= 2) {
    const actions: RobotAction[] = [];
    let clock = 0;
    const at = (wanted: number) => {
      const t = round3(actions.length ? Math.max(wanted, actions.at(-1)!.t + SPACING) : wanted);
      clock = t;
      return t;
    };
    const goto = (t: number, point: DriveSample, length: number): RobotAction => ({
      t: at(t), do: 'goto', to: [round2(point.x), round2(point.z)],
      // Room enough to drive the leg slowly (half speed) and turn first.
      timeout: Math.min(120, Math.max(12, Math.ceil(length / 0.6 + 4))), otherwise: 'continue',
    });
    if (lead) actions.push(goto(0, first, Math.hypot(first.x - from[0], first.z - from[1])));
    let waited = 0;
    let arrival: number | undefined;
    for (const run of runs) {
      waited += run.still;
      const kept = thin(run.points, tolerance, obstacles, Math.max(0.05, body.radius - GRAZE));
      for (let index = 1; index < kept.length; index++) {
        const a = kept[index - 1]!;
        const b = kept[index]!;
        actions.push(goto(index === 1 ? Math.max(waited, clock) : clock, b, Math.hypot(b.x - a.x, b.z - a.z)));
      }
      const [a, b] = kept.slice(-2) as [DriveSample, DriveSample];
      arrival = Math.atan2(-(b.x - a.x), -(b.z - a.z));
    }
    // Facing elsewhere at the end than the way it came: « Se tourner » (0°: towards −Z, as in the game).
    const facing = arrival ?? first.heading;
    if (Math.abs(degrees(last.heading - facing)) >= TURN_MIN) {
      actions.push({ t: at(Math.max(waited + beforeTurn, clock)), do: 'turn', heading: degrees(last.heading), timeout: 6, otherwise: 'continue' });
    }
    if (actions.length <= limit) return { actions, metres: round2(metres), seconds: round2(last.t - first.t), tolerance: round3(tolerance) };
  }
  return `Trajet trop long pour la piste (au plus ${limit} action(s) de plus) : enregistrez-le en plusieurs fois.`;
}

/** Where the track has R-01 at instant `t`: its last destination before, or the start of the room. */
export function placeAt(track: RobotTrack | undefined, t: number, start: readonly number[]): [number, number] {
  const before = (track?.actions ?? []).filter((action): action is Extract<RobotAction, { do: 'goto' }> => action.do === 'goto' && action.t < t - 1e-9);
  const goal = before.sort((a, b) => a.t - b.t).at(-1);
  return goal ? [goal.to[0], goal.to[1]] : [start[0]!, start[2]!];
}

export interface RecordedClip {
  readonly clip: AnimationClip;
  /** The robot track written (created when the clip had none). */
  readonly track: string;
  readonly added: number;
  /** Clip seconds the actions after the instant were pushed back. */
  readonly shifted: number;
  readonly recorded: Recorded;
}

/**
 * A recording written into a clip at instant `t` (the playhead), one change: the actions recorded
 * from `t`, the actions of the track at or after `t` pushed back by the time the recording takes,
 * the clip lengthened if they no longer fit. The robot track is created if the clip has none.
 */
export function recordInto(clip: AnimationClip, samples: readonly DriveSample[], t: number, start: readonly number[], obstacles: readonly SolidLike[], body: RouteBody): RecordedClip | string {
  const existing = clip.tracks.find((track): track is RobotTrack => track.type === 'robot');
  if (existing?.locked) return 'La piste « Robot » est verrouillée.';
  if (!existing && clip.tracks.length >= ANIMATION_LIMITS.tracks) return `Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`;
  const room = 32 - (existing?.actions.length ?? 0);
  if (room <= 0) return 'La piste « Robot » est pleine (32 actions).';
  const recorded = recordedActions(samples, placeAt(existing, t, start), obstacles, body, room);
  if (typeof recorded === 'string') return recorded;
  const placed = recorded.actions.map(action => ({ ...action, t: round3(action.t + t) }));
  const span = placed.at(-1)!.t - t + SPACING;
  const later = (existing?.actions ?? []).filter(action => action.t >= t - 1e-9);
  const shifted = later.length ? round3(span) : 0;
  const actions = [
    ...(existing?.actions ?? []).filter(action => action.t < t - 1e-9),
    ...placed,
    ...later.map(action => ({ ...action, t: round3(action.t + shifted) })),
  ];
  const end = Math.max(clip.duration, actions.at(-1)!.t + 0.5);
  if (end > ANIMATION_LIMITS.duration) return `L’animation dépasserait ${ANIMATION_LIMITS.duration} s : enregistrez un trajet plus court.`;
  const duration = round3(end);
  if (existing) {
    const track: RobotTrack = { ...existing, actions };
    return { clip: { ...clip, duration, tracks: clip.tracks.map(item => (item === existing ? track : item)) }, track: existing.id, added: placed.length, shifted, recorded };
  }
  const id = trackId(clip, 'robot');
  const made: RobotTrack = { id, type: 'robot', enabled: true, actions };
  return { clip: { ...addTrack(clip, made), duration }, track: id, added: placed.length, shifted, recorded };
}
