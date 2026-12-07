import { ANIMATION_LIMITS, type AnimationClip, type AnimationTrack, type RobotAction, type RobotCommand } from './schema';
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
  /** Actions of the hands written. */
  readonly hands: number;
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
 * The readings kept between `lo` and `hi` (Douglas–Peucker): the ends and the `forced` ones (where
 * a hand acted), and a reading where the way bends more than `tolerance`, or where the straight
 * line between the kept readings would meet a fixed solid. Indices into `readings`, in order.
 */
function thin(readings: readonly DriveSample[], lo: number, hi: number, forced: readonly number[], tolerance: number, obstacles: readonly SolidLike[], radius: number): number[] {
  const keep = new Set([lo, hi, ...forced.filter(index => index > lo && index < hi)]);
  const sorted = [...keep].sort((a, b) => a - b);
  const stack: [number, number][] = sorted.slice(1).map((index, at) => [sorted[at]!, index]);
  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (b - a < 2) continue;
    let worst = -1;
    let far = -1;
    for (let index = a + 1; index < b; index++) {
      const d = deviation(readings[index]!, readings[a]!, readings[b]!);
      if (d > far) { far = d; worst = index; }
    }
    const blocked = far <= tolerance && obstacles.length > 0
      && legBlock([readings[a]!.x, readings[a]!.z], [readings[b]!.x, readings[b]!.z], obstacles, radius) !== undefined;
    if (far > tolerance || blocked) {
      const split = far > 1e-6 ? worst : (a + b) >> 1;
      keep.add(split);
      stack.push([a, split], [split, b]);
    }
  }
  return [...keep].sort((a, b) => a - b);
}

/** What R-01's hands did while it was driven (simulation time), as actions of the track. */
export interface HandSample {
  readonly t: number;
  readonly action: Extract<RobotCommand, { do: 'interact' | 'grip' | 'lamp' | 'jump' | 'head' }>;
}

/**
 * The actions of a recording, timed from 0: an « Aller à » to where R-01 is first (when `from`,
 * where the track has it at that instant, is further than the arrival distance of the game), then
 * the thinned way of each run, the hands' actions where R-01 stood when they came (a destination is
 * kept there, and a « Se tourner » first when it faced elsewhere than the way it came), and a last
 * « Se tourner » if it ended facing elsewhere. Fits in `limit` actions by raising the tolerance;
 * refused with a reason otherwise.
 */
export function recordedActions(samples: readonly DriveSample[], from: readonly [number, number], obstacles: readonly SolidLike[], body: RouteBody, limit: number, hands: readonly HandSample[] = []): Recorded | string {
  const readings = cleanSamples(samples);
  if (readings.length < 2) return 'Trop court : pilotez R-01 un moment pendant l’enregistrement.';
  const first = readings[0]!;
  const last = readings.at(-1)!;
  // Runs of readings where R-01 moved; `idle[i]`: seconds it stood still up to reading i.
  const runs: [number, number][] = [];
  const idle: number[] = [0];
  let metres = 0;
  /** The last reading R-01 moved to. */
  let stopped = 0;
  for (let index = 1; index < readings.length; index++) {
    const a = readings[index - 1]!;
    const b = readings[index]!;
    const step = Math.hypot(b.x - a.x, b.z - a.z);
    if (step > STILL) {
      metres += step;
      const run = runs.at(-1);
      if (run && run[1] === index - 1) run[1] = index;
      else runs.push([index - 1, index]);
      stopped = index;
      idle.push(idle[index - 1]!);
    } else idle.push(idle[index - 1]! + b.t - a.t);
  }
  // Each hand at the last reading at or before it (one that came before the first: at the first).
  const acted = hands
    .filter(hand => Number.isFinite(hand.t) && hand.t <= last.t + 0.2)
    .map(hand => {
      let index = 0;
      while (index + 1 < readings.length && readings[index + 1]!.t <= hand.t + 1e-9) index++;
      return { index, action: hand.action };
    });
  const turned = Math.abs(degrees(last.heading - first.heading)) >= TURN_MIN;
  if (!runs.length && !turned && !acted.length) return 'R-01 n’a pas bougé pendant l’enregistrement.';
  // After the last move: when R-01 began to turn (2° and more).
  const rest = readings[stopped]!;
  const turning = readings.findIndex((reading, index) => index > stopped && Math.abs(degrees(reading.heading - rest.heading)) >= 2);
  const turnAt = turning > 0 ? turning - 1 : stopped;
  const lead = Math.hypot(first.x - from[0], first.z - from[1]) >= 0.1;
  const forced = acted.map(hand => hand.index);
  for (let tolerance = TOLERANCE; tolerance <= TOLERANCE * 16 + 1e-9; tolerance *= 2) {
    const actions: RobotAction[] = [];
    const at = (wanted: number) => round3(actions.length ? Math.max(wanted, actions.at(-1)!.t + SPACING) : wanted);
    const turnTo = (t: number, heading: number) => actions.push({ t: at(t), do: 'turn', heading: degrees(heading), timeout: 6, otherwise: 'continue' });
    let facing = first.heading;
    if (lead) {
      actions.push({ t: 0, do: 'goto', to: [round2(first.x), round2(first.z)], timeout: Math.max(12, Math.ceil(Math.hypot(first.x - from[0], first.z - from[1]) / 0.6 + 4)), otherwise: 'continue' });
      facing = Math.atan2(-(first.x - from[0]), -(first.z - from[1]));
    }
    // In the order of the readings: a hand at a reading before the leg that leaves it.
    type Event = { key: number; goto?: [number, number]; hand?: HandSample['action'] };
    const events: Event[] = [];
    for (const [lo, hi] of runs) {
      const kept = thin(readings, lo, hi, forced, tolerance, obstacles, Math.max(0.05, body.radius - GRAZE));
      for (let index = 1; index < kept.length; index++) events.push({ key: kept[index - 1]! + 0.5, goto: [kept[index - 1]!, kept[index]!] });
    }
    acted.forEach((hand, order) => events.push({ key: hand.index + 0.25 + order * 1e-7, hand: hand.action }));
    events.sort((a, b) => a.key - b.key);
    for (const event of events) {
      if (event.goto) {
        const [i, j] = event.goto;
        const a = readings[i]!;
        const b = readings[j]!;
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        // Room enough to drive the leg slowly (half speed) and turn first.
        actions.push({ t: at(idle[i]!), do: 'goto', to: [round2(b.x), round2(b.z)], timeout: Math.min(120, Math.max(12, Math.ceil(length / 0.6 + 4))), otherwise: 'continue' });
        facing = Math.atan2(-(b.x - a.x), -(b.z - a.z));
        continue;
      }
      const index = Math.floor(event.key);
      const reading = readings[index]!;
      // The hands act in front of R-01: facing where it faced then.
      if (Math.abs(degrees(reading.heading - facing)) >= TURN_MIN) {
        turnTo(idle[index]!, reading.heading);
        facing = reading.heading;
      }
      const hand = event.hand!;
      const previous = actions.at(-1);
      // Several clicks of the head one way: one action of several steps.
      if (hand.do === 'head' && previous?.do === 'head' && previous.direction === hand.direction && previous.steps < 12) {
        actions[actions.length - 1] = { ...previous, steps: previous.steps + hand.steps };
        continue;
      }
      actions.push({ ...hand, t: at(idle[index]!) } as RobotAction);
    }
    // Facing elsewhere at the end than the way it came: « Se tourner » (0°: towards −Z, as in the game).
    if (Math.abs(degrees(last.heading - facing)) >= TURN_MIN) turnTo(idle[turnAt]!, last.heading);
    if (actions.length && actions.length <= limit) return { actions, metres: round2(metres), seconds: round2(last.t - first.t), tolerance: round3(tolerance), hands: acted.length };
    if (!actions.length) return 'R-01 n’a pas bougé pendant l’enregistrement.';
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
  /** The start R-01 is now supposed to have in this clip (`robotFrom`), when the recording set it. */
  readonly assumed?: NonNullable<AnimationClip['robotFrom']>;
}

/**
 * Where an animation that does not start with the level supposes R-01 is, taken from a recording
 * (docs/39 § 10.3): the point and heading the recording began at, when nothing in the clip says
 * otherwise. Not for a clip played at the level's start (R-01 is at the room's start then), one
 * with a start of its own, nor when the track already moves or turns R-01 before the instant.
 */
export function recordedStart(clip: AnimationClip, samples: readonly DriveSample[], t: number): NonNullable<AnimationClip['robotFrom']> | undefined {
  if (clip.autoplay || clip.robotFrom) return undefined;
  const track = clip.tracks.find((item): item is RobotTrack => item.type === 'robot');
  if (track?.actions.some(action => (action.do === 'goto' || action.do === 'turn') && action.t < t - 1e-9)) return undefined;
  const first = cleanSamples(samples)[0];
  if (!first) return undefined;
  const degrees = Math.round(first.heading * 180 / Math.PI);
  const heading = ((degrees + 180) % 360 + 360) % 360 - 180;
  return { at: [round2(first.x), round2(first.z)], heading: heading === -180 ? 180 : heading };
}

/**
 * A recording written into a clip at instant `t` (the playhead), one change: the actions recorded
 * from `t`, the actions of the track at or after `t` pushed back by the time the recording takes,
 * the clip lengthened if they no longer fit. The robot track is created if the clip has none.
 */
export function recordInto(clip: AnimationClip, samples: readonly DriveSample[], t: number, start: readonly number[], obstacles: readonly SolidLike[], body: RouteBody, hands: readonly HandSample[] = []): RecordedClip | string {
  const existing = clip.tracks.find((track): track is RobotTrack => track.type === 'robot');
  if (existing?.locked) return 'La piste « Robot » est verrouillée.';
  if (!existing && clip.tracks.length >= ANIMATION_LIMITS.tracks) return `Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`;
  const room = 32 - (existing?.actions.length ?? 0);
  if (room <= 0) return 'La piste « Robot » est pleine (32 actions).';
  const assumed = recordedStart(clip, samples, t);
  const recorded = recordedActions(samples, assumed ? assumed.at : placeAt(existing, t, start), obstacles, body, room, hands);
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
  const base = assumed ? { ...clip, robotFrom: assumed } : clip;
  const extra = assumed ? { assumed } : {};
  if (existing) {
    const track: RobotTrack = { ...existing, actions };
    return { clip: { ...base, duration, tracks: clip.tracks.map(item => (item === existing ? track : item)) }, track: existing.id, added: placed.length, shifted, recorded, ...extra };
  }
  const id = trackId(clip, 'robot');
  const made: RobotTrack = { id, type: 'robot', enabled: true, actions };
  return { clip: { ...addTrack(base, made), duration }, track: id, added: placed.length, shifted, recorded, ...extra };
}
