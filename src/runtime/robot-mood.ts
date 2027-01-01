import type { AnimationCue } from '../content/animation/cues';
import type * as Standing from './standing-moods';
import type { StandingArms } from './standing-moods';
import type { MoodSide } from '../content/robot-moods';
import type { ARM_CHANNELS, LEG_CHANNELS } from '../content/animation/gesture';

/** A sound of a gesture's key and its loudness, 0 to 1 (docs/36 § 12.6, volume v53). */
export interface GestureSound {
  readonly cue: AnimationCue;
  readonly volume: number;
}
/**
 * R-01's small moods (docs/36-animations-robot.md): what the robot does when the player waits,
 * succeeds, fails, falls or stands at an edge. Presentation only: it reads a few facts given by
 * the session and returns offsets for the existing joints of the low poly model (chassis, tracks,
 * neck, head). It never changes the world, the replay or the save; time is the page's clock.
 * Pure: no DOM, no rendering, a local random sequence for the variations.
 */

/** Offsets added to the pose of the low poly robot (metres and radians). */
export interface MoodPose {
  /** Chassis height, front-up pitch, lean to the right and sideways shift. */
  readonly lift: number;
  readonly pitch: number;
  readonly roll: number;
  readonly shift: number;
  /** Left and right tracks: height and front-up pitch. */
  readonly tracks: readonly [MoodTrack, MoodTrack];
  /** Neck height (never above the rest of the neck: the head must not rise into a ceiling). */
  readonly neck: number;
  /** Head turn (left positive), look up (positive) and lean to the right. */
  readonly yaw: number;
  readonly headPitch: number;
  readonly headRoll: number;
  /** Eyes: 0 open, 1 shut (the lids close over the two lenses of the visor). */
  readonly eyes: number;
  /** Dizzy (RIG-16, robot-dizzy.ts): the part of the lean that also sways a standing body, and how much the arms flail (0 to 1). */
  readonly stagger?: { readonly roll: number; readonly pitch: number; readonly arms: number; readonly phase: number };
  /**
   * docs/202: what a gesture adds to the arms held out and to the legs, by channel (radians, metres,
   * shares of 1). Absent: the gesture leaves them alone; there, even at rest, the arms come out.
   */
  readonly arms?: Limbs<typeof ARM_CHANNELS[number]>;
  readonly legs?: Limbs<typeof LEG_CHANNELS[number]>;
  /** docs/245: the lean of the hull (rad) on its two legs, where `pitch` and `roll` are the tank's. Absent: upright. */
  readonly standing?: { readonly pitch: number; readonly roll: number };
}

export type Limbs<Channel extends string> = Readonly<Record<Channel, number>>;

export interface MoodTrack {
  readonly lift: number;
  readonly pitch: number;
}

export const NEUTRAL_MOOD: MoodPose = {
  lift: 0, pitch: 0, roll: 0, shift: 0, tracks: [{ lift: 0, pitch: 0 }, { lift: 0, pitch: 0 }],
  neck: 0, yaw: 0, headPitch: 0, headRoll: 0, eyes: 0,
};

/** Reactions to what the player did or to what happened near the robot. */
export type Reaction = 'yes' | 'answer' | 'victory' | 'no' | 'wrong' | 'surprise' | 'ghost' | 'grabbed' | 'reach' | 'notice' | 'curious' | 'fear' | 'dark' |
  /** Played only when an animation or a reaction of the room asks for them (« Réagir », v50). */
  'discouraged' | 'bump' | 'proud' | 'boot' | 'relief';

export type MoodId = Reaction | 'glance' | 'look-player' | 'sigh' | 'tap' | 'doze' | 'drowsy' | 'fall-asleep' | 'sleep' |
  'breathe' | 'wake' | 'vertigo' | 'edge' | 'fall' | 'dizzy' | 'shutdown' | 'off' | 'gesture' | 'discouraged' | 'bump' | 'strain' | 'proud' | 'boot' | 'relief' | 'lift' | 'perched' | 'fear' | 'listen' |
  /** Standing only (docs/245). */
  'stretch' | 'hands' | 'scratch' | 'squats' | 'legs';

/** An author's gesture (docs/36 § 12): its pose at a time from its start, and its length. */
export interface GesturePlay {
  readonly id: string;
  readonly seconds: number;
  pose(seconds: number): MoodPose;
  /** Sounds of the keys passed from `from` (excluded) to `to` (included), seconds from its start. */
  sounds?(from: number, to: number): readonly GestureSound[];
}

/**
 * Seconds each animation lasts; held poses (`drowsy`, `sleep`, `edge`, `fall`, `off`) have none, nor
 * `strain`, which lasts as long as the effort (and keeps trembling).
 */
export const MOOD_DURATIONS: Readonly<Partial<Record<MoodId, number>>> = {
  yes: 0.5, answer: 0.8, victory: 1.8, no: 0.6, wrong: 1.0, surprise: 0.6, ghost: 1.2, grabbed: 0.4, discouraged: 1.8, bump: 0.4, proud: 0.5, reach: 0.6, boot: 1.0, relief: 0.8, notice: 1.2, curious: 1.0, perched: 2, fear: 1.2, dark: 1.2,
  glance: 2, 'look-player': 1.6, sigh: 1.5, tap: 1.2, doze: 4, 'fall-asleep': 1.5, breathe: 3, wake: 0.4,
  vertigo: 2, dizzy: 1, shutdown: 1.5, stretch: 3.2, hands: 3, scratch: 2.3, squats: 2.4, legs: 2.5,
};

/** What each animation turns into once it is over (absent: back to neutral). */
const AFTER: Partial<Record<MoodId, MoodId>> = {
  doze: 'drowsy', 'fall-asleep': 'sleep', breathe: 'sleep', vertigo: 'edge', shutdown: 'off',
};

/** Held poses: still, no frame needed once reached. */
const HELD = new Set<MoodId>(['drowsy', 'sleep', 'edge', 'fall', 'off', 'lift']);

/** Moods of the waiting ladder: any input of the player ends them at once. */
const IDLE = new Set<MoodId>(['glance', 'look-player', 'sigh', 'tap', 'doze', 'drowsy', 'fall-asleep', 'sleep', 'breathe', 'vertigo', 'edge', 'perched', 'stretch', 'hands', 'scratch', 'squats', 'legs']);

/** The robot was asleep or dozing: an input wakes it with a start. */
const SLEEPY = new Set<MoodId>(['doze', 'drowsy', 'fall-asleep', 'sleep', 'breathe']);

/** Reactions kept by « animations réduites » (the player still sees success and failure). */
const ESSENTIAL = new Set<MoodId>(['yes', 'answer', 'victory', 'no', 'wrong', 'ghost', 'grabbed', 'gesture', 'shutdown', 'off']);

/** Failures (docs/36 § 6.4): three of them within `DISCOURAGING` seconds discourage the robot (E3). */
const FAILURES = new Set<MoodId>(['no', 'wrong', 'ghost']);
export const DISCOURAGING = 60;

/** Priority: energy > terrain > success and failure > surprise > waiting. */
const PRIORITY: Partial<Record<MoodId, number>> = {
  shutdown: 5, off: 5, fall: 4, dizzy: 4, yes: 3, answer: 3, victory: 3, no: 3, wrong: 3, ghost: 3, grabbed: 3, discouraged: 3, gesture: 3, surprise: 2, bump: 2, strain: 2, proud: 2, reach: 2, boot: 2, curious: 2, fear: 2, dark: 2, wake: 2,
};
const priority = (id: MoodId | undefined) => (id ? PRIORITY[id] ?? 1 : 0);

/** Time to blend from one mood to the next (s): an input ends a waiting mood in less than 0.2 s. */
export const MOOD_BLEND = 0.18;

/** Drop in front of the robot that makes it dizzy, and fall height that stuns it on landing (m). */
export const EDGE_DROP = 0.3;
/** Both more than a plain jump (`JUMP_HEIGHT`), which is no fall. */
const FALL_POSE = 0.38;
const STUNNING_FALL = 0.4;
const beyond = (leap = 0, drop: number) => Math.max(drop, leap + 0.03);
/** Angle between two head turns (radians, 0 to π). */
const turned = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** B2: the robot turned this much (radians) since it started listening: its head turns again. */
const LISTEN_TURN = 0.25;
/** T2: a support this much above the room's floor (m) makes the robot look down from time to time. */
export const PERCHED_HEIGHT = 0.3;
/** N1: below this share of its charge, R-01 holds its head and neck a little lower (docs/36 § 6.6). */
export const LOW_BATTERY = 0.2;
const LOW_NECK = -0.012;
const LOW_HEAD = -0.1;
/** N1: the eyes half shut. */
const LOW_EYES = 0.35;
/**
 * T8: a ground steeper than this (rad, about 20 cm a metre) under the robot along its heading:
 * the head held low climbing, raised going down (ramps reach 0.29 rad, stairs 0.54).
 */
export const STEEP_SLOPE = 0.19;
/** T8: the slope state for a ground pitch (rad, nose up positive). */
export const inclineOf = (pitch: number): -1 | 0 | 1 => (pitch > STEEP_SLOPE ? 1 : pitch < -STEEP_SLOPE ? -1 : 0);
const INCLINE_HEAD = 0.16;
const INCLINE_NECK = -0.008;
/** T5: a landing this much higher than the floor it jumped from (m), more than a step. */
const LEDGE_RISE = 0.1;
/** Seconds without input before a nearby change can startle the robot. */
const SURPRISE_QUIET = 1.5;

export interface MoodSettings {
  /** Seconds without input before the waiting moods (the level's `settings.idleReactions`); null: never. */
  readonly idleDelay: number | null;
  /** « Animations réduites »: only success, failure and the battery running out. */
  readonly reduced: boolean;
}

/** Facts read by the session at each rendered tick. */
export interface MoodFacts {
  /** Page clock, seconds. */
  readonly now: number;
  /** A drop of more than EDGE_DROP just in front of the chassis. */
  readonly edge: boolean;
  readonly airborne: boolean;
  /** Feet height of the robot (m). */
  readonly height: number;
  /** How high a plain jump takes it in this level (m); absent, as always. */
  readonly leap?: number;
  /** The battery is empty. */
  readonly empty: boolean;
  /** T6: the robot just ran into an obstacle at more than half speed (World.bumps went up), front or rear. */
  readonly bumped?: 'front' | 'rear';
  /** T7: the robot pushes a block, or presses against something that does not move (World.straining). */
  readonly straining?: boolean;
  /** T2: standing on a support more than PERCHED_HEIGHT above the room's floor (no drop just ahead: `edge`). */
  readonly perched?: boolean;
  /** B2: a console within reach speaks; the head turn towards its screen (radians, relative to the body). */
  readonly listening?: number;
  /** T9: carried up (1) or down (-1) by a lift while standing still (World.riding). */
  readonly riding?: -1 | 0 | 1;
  /** N1: the battery of a battery room is under LOW_BATTERY (and not empty). */
  readonly low?: boolean;
  /** T8: on a steep slope, climbing (1) or going down (-1) (see STEEP_SLOPE). */
  readonly incline?: -1 | 0 | 1;
  /** docs/245: R-01 is on its two legs, and what its arms may do; undefined: a tank. */
  readonly standing?: StandingArms;
}

interface Playing {
  readonly id: MoodId;
  readonly start: number;
  /** -1 or 1: side of a glance, a tap or a look over the shoulder; -1 mirrors a gesture. */
  readonly side: number;
  /** Surprise: head turn towards the source (radians, relative to the body). */
  readonly towards?: number;
  /** `gesture`: the author's gesture being played; on another mood, the gesture played in its place. */
  readonly gesture?: GesturePlay;
  /** Standing, how long it lasts when that is not the tank's time (s). */
  readonly seconds?: number | undefined;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};
/** 0 → 1 → 0 over the animation. */
const bell = (t: number) => Math.sin(Math.PI * clamp01(t));
/** Up in `attack`, held, down in the last `release` (fractions of the animation). */
const envelope = (t: number, attack: number, release: number) => Math.min(smooth(t / attack), smooth((1 - t) / release));

function pose(partial: Partial<Omit<MoodPose, 'tracks'>> & { tracks?: readonly [MoodTrack, MoodTrack] }): MoodPose {
  return { ...NEUTRAL_MOOD, ...partial };
}

const SLEEP_POSE = pose({ lift: -0.02, neck: -0.08, headPitch: -0.4, eyes: 1 });
const DROWSY_POSE = pose({ neck: -0.03, headPitch: -0.15, eyes: 0.6 });
const EDGE_POSE = pose({ pitch: 0.05, neck: -0.04, headPitch: -0.1, tracks: [{ lift: 0, pitch: 0.04 }, { lift: 0, pitch: 0.04 }] });
const FALLING_POSE = pose({ neck: -0.04, headPitch: 0.2 });
const OFF_POSE = pose({ lift: -0.02, neck: -0.08, headPitch: -0.5, eyes: 1 });
/** A blink: the lids shut and open again within `width` of a mood's normalised time around `at`. */
const blink = (t: number, at: number, width = 0.08) => bell(clamp01((t - at) / width + 0.5));

/**
 * The pose of one mood at `seconds` from its start. `headYaw` is where the head looks now
 * (radians, relative to the body): a surprise turns it towards the source from there.
 */
export function moodPose(playing: Playing, seconds: number, headYaw = 0): MoodPose {
  if (playing.gesture) {
    const own = playing.gesture.pose(Math.min(seconds, playing.gesture.seconds));
    return playing.side < 0 ? mirrored(own) : own;
  }
  const duration = MOOD_DURATIONS[playing.id];
  const t = duration ? clamp01(seconds / duration) : 1;
  const side = playing.side;
  switch (playing.id) {
    case 'glance': {
      // Left, right, back: one full turn of a sine, softened at both ends.
      const env = envelope(t, 0.15, 0.15);
      return pose({ yaw: side * 0.7 * Math.sin(2 * Math.PI * t) * env, headPitch: 0.05 * env, eyes: blink(t, 0.5) });
    }
    case 'look-player': {
      const env = envelope(t, 0.2, 0.2);
      return pose({ yaw: side * 1.5 * env, headPitch: 0.25 * env, headRoll: side * 0.15 * env });
    }
    case 'sigh':
      return pose({ lift: -0.015 * bell(t), neck: -0.01 * bell(t), headPitch: -0.2 * bell(t) });
    case 'tap': {
      // The front of one track lifts and drops three times (a foot tapping).
      const tap = Math.max(0, Math.sin(2 * Math.PI * 3 * t));
      const track = { lift: 0.004 * tap, pitch: 0.1 * tap };
      return pose({ tracks: side < 0 ? [track, { lift: 0, pitch: 0 }] : [{ lift: 0, pitch: 0 }, track] });
    }
    case 'doze': {
      // Two slow nods: the head sinks for 80 % of each half, then jerks back up.
      const half = (t * 2) % 1;
      const nod = half < 0.8 ? smooth(half / 0.8) : 1 - smooth((half - 0.8) / 0.2);
      const settle = smooth(t / 0.1);
      // The lids fall with each nod and open with the jerk.
      return pose({ neck: -0.03 * settle, headPitch: -0.45 * nod * settle + DROWSY_POSE.headPitch * smooth((t - 0.9) / 0.1), eyes: Math.max(0.9 * nod * settle, DROWSY_POSE.eyes * smooth((t - 0.9) / 0.1)) });
    }
    case 'drowsy':
      return DROWSY_POSE;
    case 'fall-asleep':
      return mix(DROWSY_POSE, SLEEP_POSE, smooth(t));
    case 'sleep':
      return SLEEP_POSE;
    case 'breathe': {
      const breath = Math.sin(Math.PI * t) ** 2;
      return { ...SLEEP_POSE, lift: SLEEP_POSE.lift - 0.006 * breath, headPitch: SLEEP_POSE.headPitch + 0.04 * breath };
    }
    case 'wake':
      // A start: the hull jumps up a little (the blend brings the neck back up meanwhile).
      return pose({ lift: 0.01 * bell(t), pitch: 0.03 * bell(t), eyes: blink(t, 0.6, 0.5) * 0.5 });
    case 'vertigo': {
      // Looks down over the edge, recoils, shivers; then holds the edge pose.
      const look = t < 0.4 ? smooth(t / 0.4) : 1 - smooth((t - 0.4) / 0.2);
      const recoil = smooth((t - 0.4) / 0.2);
      const shiver = 0.015 * Math.sin(2 * Math.PI * 9 * t) * bell(t);
      const front = 0.04 * recoil;
      return pose({
        pitch: EDGE_POSE.pitch * recoil, roll: shiver, neck: -0.04 * recoil,
        headPitch: -0.4 * look + EDGE_POSE.headPitch * recoil, tracks: [{ lift: 0, pitch: front }, { lift: 0, pitch: front }],
      });
    }
    case 'edge':
      return EDGE_POSE;
    case 'fall':
      return FALLING_POSE;
    case 'dizzy': {
      // The head draws two small circles, slowing down.
      const env = 1 - smooth(t);
      const angle = 4 * Math.PI * t;
      return pose({ headPitch: 0.12 * Math.sin(angle) * env, headRoll: 0.15 * Math.cos(angle) * env, yaw: 0.1 * Math.sin(angle / 2) * env, eyes: 0.5 * env });
    }
    case 'yes':
      return pose({ headPitch: -0.3 * bell(t) });
    case 'answer':
      return pose({ headPitch: -0.3 * Math.abs(Math.sin(2 * Math.PI * t)), lift: 0.012 * bell(t) });
    case 'victory': {
      // A little dance: tracks lifted in turn, the hull rocking, the head answering the other way.
      const beat = Math.sin(2 * Math.PI * 3 * t);
      const env = envelope(t, 0.1, 0.15);
      return pose({
        roll: 0.08 * beat * env, lift: 0.008 * Math.abs(beat) * env,
        tracks: [{ lift: 0.015 * Math.max(0, beat) * env, pitch: 0 }, { lift: 0.015 * Math.max(0, -beat) * env, pitch: 0 }],
        neck: -0.03 * Math.abs(Math.sin(2 * Math.PI * 2 * t)) * env, headRoll: -0.15 * beat * env, headPitch: 0.1 * env,
      });
    }
    case 'no':
      return pose({ yaw: 0.35 * Math.sin(2 * Math.PI * 2 * t) * envelope(t, 0.1, 0.2) });
    case 'wrong': {
      const env = envelope(t, 0.25, 0.3);
      return pose({ headPitch: -0.35 * env, neck: -0.03 * env, lift: -0.012 * env });
    }
    case 'ghost': {
      // E4, a false lead: the head tilts to one side, then the other (« hmm? »), the hull shrugs.
      const env = envelope(t, 0.15, 0.25);
      return pose({ headRoll: side * 0.28 * Math.sin(2 * Math.PI * t) * env, headPitch: 0.08 * env, lift: 0.008 * bell(t / 0.5) - 0.006 * bell((t - 0.5) / 0.5) });
    }
    case 'grabbed': {
      // R4: a quick look down at what the gripper holds, then a small nod.
      const look = bell(t / 0.55);
      const nod = bell((t - 0.5) / 0.5);
      return pose({ headPitch: -0.28 * look - 0.18 * nod, neck: -0.008 * look });
    }
    case 'discouraged': {
      // E3, after three failures within a minute: a long sigh, head hung, then a look at the player.
      const sigh = bell(Math.min(1, t / 0.65));
      const look = envelope((t - 0.55) / 0.45, 0.3, 0.35);
      return pose({
        lift: -0.018 * sigh, neck: -0.022 * sigh, headPitch: -0.4 * sigh + 0.22 * look,
        yaw: side * 1.2 * look, headRoll: side * 0.12 * look, eyes: 0.5 * sigh,
      });
    }
    case 'reach': {
      // E5, nothing within reach: the head tilts, the hull leans forward as if to reach further.
      const env = envelope(t, 0.25, 0.35);
      return pose({ headRoll: side * 0.22 * env, pitch: -0.035 * env, headPitch: 0.1 * env });
    }
    case 'boot': {
      // B3, start of a level: the neck rises in three notches, the head looks left then right,
      // the tracks lift in turn.
      const notches = Math.min(3, Math.floor(t / 0.12) + smooth((t / 0.12) % 1 / 0.5)) / 3;
      const sweep = Math.sin(2 * Math.PI * clamp01((t - 0.3) / 0.6)) * bell(clamp01((t - 0.3) / 0.6));
      return pose({
        neck: -0.035 * (1 - notches), headPitch: -0.25 * (1 - notches), yaw: side * 0.45 * sweep,
        tracks: [{ lift: 0.008 * bell((t - 0.55) / 0.2), pitch: 0.05 * bell((t - 0.55) / 0.2) }, { lift: 0.008 * bell((t - 0.75) / 0.2), pitch: 0.05 * bell((t - 0.75) / 0.2) }],
      });
    }
    case 'relief': {
      // S4, the vertigo over: the hull sinks, then comes back up (a breath out).
      const down = bell(clamp01(t / 0.55));
      const up = bell(clamp01((t - 0.45) / 0.55));
      return pose({ lift: -0.014 * down + 0.004 * up, headPitch: -0.06 * down });
    }
    case 'fear': {
      // S2, the room suddenly dark: neck in, hull leaning back, then a shiver in roll.
      const env = envelope(t, 0.12, 0.3);
      const shiver = 0.02 * Math.sin(2 * Math.PI * 10 * t) * bell(clamp01((t - 0.25) / 0.6));
      return pose({ neck: -0.035 * env, pitch: 0.05 * env, lift: -0.006 * env, headPitch: -0.12 * env, roll: shiver });
    }
    case 'dark': {
      // T10, driving into the dark with the lamp off: the neck pulls in, the head sweeps slowly
      // from one side to the other, looking.
      const env = envelope(t, 0.15, 0.25);
      return pose({ neck: -0.03 * env, headPitch: -0.05 * env, yaw: side * 0.4 * Math.sin(2 * Math.PI * t) * env, lift: -0.004 * env });
    }
    case 'listen': {
      // B2, a console speaks: the head turns to its screen and sways a little, as long as it speaks.
      const turn = playing.towards === undefined ? 0 : playing.towards - headYaw;
      const settle = smooth(Math.min(1, seconds / 0.35));
      return pose({ yaw: turn * settle, headPitch: 0.06 * settle, headRoll: 0.07 * Math.sin(2 * Math.PI * 0.6 * seconds) * settle });
    }
    case 'perched': {
      // T2, high up: the neck sinks in, two quick looks down over the side.
      const env = envelope(t, 0.15, 0.2);
      const looks = Math.max(bell((t - 0.15) / 0.3), bell((t - 0.55) / 0.3));
      return pose({ neck: -0.02 * env, headPitch: -0.35 * looks, yaw: side * 0.35 * looks * (t < 0.5 ? 1 : -1) });
    }
    case 'lift': {
      // T9, riding a lift: the head looks the way it goes, the hull sits a little lower. Held, so
      // nothing is drawn for it once in place (the ride itself redraws the view).
      const dir = playing.towards ?? 1;
      return pose({ headPitch: 0.22 * dir, lift: -0.008, neck: -0.006 });
    }
    case 'strain': {
      // T7, effort: the hull leans into the push and trembles in roll as long as it lasts.
      const lean = smooth(Math.min(1, seconds / 0.3));
      const tremble = Math.sin(2 * Math.PI * 9 * seconds);
      return pose({ pitch: -0.05 * lean, roll: 0.012 * tremble * lean, neck: -0.012 * lean, headPitch: -0.06 * lean });
    }
    case 'proud': {
      // T5, a ledge reached: the hull lifts, the head up high, then back.
      const env = envelope(t, 0.3, 0.35);
      return pose({ lift: 0.01 * env, pitch: 0.02 * env, headPitch: 0.3 * env });
    }
    case 'bump': {
      // T6, a shock against an obstacle: the hull tips away from it a moment (back when the front
      // hits, forward when reversing into it), the head shakes it off.
      const knock = bell(Math.min(1, t / 0.6));
      const env = envelope(t, 0.1, 0.3);
      return pose({ pitch: (playing.towards ?? 1) * 0.07 * knock, lift: 0.006 * knock, yaw: side * 0.18 * Math.sin(2 * Math.PI * 2.5 * t) * env, headPitch: 0.12 * knock });
    }
    case 'notice': {
      // B1, an object within reach seen for the first time: the head turns to it, then back.
      const env = envelope(t, 0.25, 0.3);
      const turn = playing.towards === undefined ? 0 : playing.towards - headYaw;
      return pose({ yaw: turn * env, headPitch: 0.05 * env });
    }
    case 'curious': {
      // S3, a marking revealed near the robot: the head turns to it and tilts, the hull leans in.
      const env = envelope(t, 0.2, 0.3);
      const turn = playing.towards === undefined ? 0 : playing.towards - headYaw;
      return pose({ yaw: turn * env, headRoll: side * 0.25 * env, headPitch: 0.12 * env, pitch: -0.025 * env });
    }
    case 'surprise': {
      const env = envelope(t, 0.15, 0.35);
      const turn = playing.towards === undefined ? 0 : playing.towards - headYaw;
      return pose({ lift: 0.01 * bell(t / 0.4), pitch: 0.04 * bell(t / 0.4), yaw: turn * env, headPitch: 0.1 * env });
    }
    case 'shutdown': {
      // Power goes: the neck sinks in four notches, the head drops, the hull settles.
      const notches = Math.min(4, Math.floor(t * 4) + smooth((t * 4) % 1 / 0.4)) / 4;
      return mix(NEUTRAL_MOOD, OFF_POSE, notches);
    }
    case 'off':
      return OFF_POSE;
    default:
      return NEUTRAL_MOOD;
  }
}

/** Blend of two poses (0: `a`, 1: `b`). */
/** Arms or legs between two poses; the one that has none is at rest. */
function mixLimbs<Channel extends string>(a: Limbs<Channel> | undefined, b: Limbs<Channel> | undefined, k: number): Limbs<Channel> | undefined {
  const some = a ?? b;
  if (!some) return undefined;
  const out = {} as Record<Channel, number>;
  for (const id of Object.keys(some) as Channel[]) {
    const from = a?.[id] ?? 0;
    out[id] = from + ((b?.[id] ?? 0) - from) * k;
  }
  return out;
}

export function mix(a: MoodPose, b: MoodPose, k: number): MoodPose {
  const at = (x: number, y: number) => x + (y - x) * k;
  const arms = mixLimbs(a.arms, b.arms, k), legs = mixLimbs(a.legs, b.legs, k);
  return {
    ...(arms && { arms }), ...(legs && { legs }),
    ...((a.standing ?? b.standing) && { standing: { pitch: at(a.standing?.pitch ?? 0, b.standing?.pitch ?? 0), roll: at(a.standing?.roll ?? 0, b.standing?.roll ?? 0) } }),
    lift: at(a.lift, b.lift), pitch: at(a.pitch, b.pitch), roll: at(a.roll, b.roll), shift: at(a.shift, b.shift),
    tracks: [
      { lift: at(a.tracks[0].lift, b.tracks[0].lift), pitch: at(a.tracks[0].pitch, b.tracks[0].pitch) },
      { lift: at(a.tracks[1].lift, b.tracks[1].lift), pitch: at(a.tracks[1].pitch, b.tracks[1].pitch) },
    ],
    neck: at(a.neck, b.neck), yaw: at(a.yaw, b.yaw), headPitch: at(a.headPitch, b.headPitch), headRoll: at(a.headRoll, b.headRoll),
    eyes: at(a.eyes, b.eyes),
  };
}

/** The same pose seen in a mirror. The joints of both arms turn in mirror already, the wrists included. */
export function mirrored(pose: MoodPose): MoodPose {
  const limbs = <T extends Readonly<Record<string, number>>>(of: T) => Object.fromEntries(Object.keys(of).map(id => [id, of[id.startsWith('left') ? id.replace('left', 'right') : id.replace('right', 'left')]])) as unknown as T;
  return {
    ...pose, roll: -pose.roll, yaw: -pose.yaw, headRoll: -pose.headRoll, shift: -pose.shift, tracks: [pose.tracks[1], pose.tracks[0]],
    ...(pose.standing && { standing: { pitch: pose.standing.pitch, roll: -pose.standing.roll } }),
    ...(pose.arms && { arms: limbs(pose.arms) }), ...(pose.legs && { legs: limbs(pose.legs) }),
  };
}

/** Same pose without the head and the neck (lamp or projector on: they follow the aim exactly). */
export function bodyOnly(value: MoodPose): MoodPose {
  return { ...value, neck: 0, yaw: 0, headPitch: 0, headRoll: 0 };
}

/**
 * Chooses and plays R-01's moods. The session calls `input` on every key, click, wheel or mouse
 * move, `react` after an action or a nearby event, `update` once per rendered tick, then `pose`.
 */
export class RobotMood {
  private playing: Playing | undefined;
  private lastInput: number;
  /** Blend from the pose shown when the mood changed. */
  private from: { pose: MoodPose; start: number } | undefined;
  private headYaw = 0;
  private nextEpisode = 0;
  private lookedAtPlayer = false;
  private dozed = false;
  private peak: number | undefined;
  /** N1: battery low. */
  private low = false;
  /** T8: steep slope under the robot (1 climbing, -1 going down). */
  private inclined: -1 | 0 | 1 = 0;

  /** T8: the slope state shown now (1 climbing, -1 going down, 0 none). */
  get incline() {
    return this.inclined;
  }
  /** Height of the floor the robot last stood on (T5). */
  private floor: number | undefined;
  private seed: number;
  /** Instants of the recent failures (E3), and whether the next failure ends in discouragement. */
  private failures: number[] = [];
  private discouraging = false;
  /** The gesture of the level played in place of a reaction (docs/238 § 4); none: its own. */
  own?: (id: MoodId) => GesturePlay | undefined;
  /** The side the level sets for it (docs/245); none: at random, a gesture of the level as written. */
  sideOf?: ((id: MoodId) => MoodSide) | undefined;
  /** What it does on its two legs (docs/245), in a level where it may stand. */
  legs?: typeof Standing | undefined;
  private standing: StandingArms | undefined;
  private fidget: MoodId | undefined;

  constructor(public settings: MoodSettings, now = 0, seed = 1) {
    this.lastInput = now;
    this.seed = seed >>> 0 || 1;
  }

  /** The mood shown now (undefined: neutral). */
  get current(): MoodId | undefined {
    return this.playing?.id;
  }

  /** The author's gesture playing now, with its start (undefined: none, or cut short by another mood). */
  get gesture(): { play: GesturePlay; start: number } | undefined {
    return this.playing?.gesture ? { play: this.playing.gesture, start: this.playing.start } : undefined;
  }

  /**
   * True while the pose changes from one frame to the next (an animation or a blend): the
   * session keeps drawing; a held pose or neutral needs no frame.
   */
  animating(now: number) {
    if (this.from && now - this.from.start < MOOD_BLEND) return true;
    return Boolean(this.playing && !HELD.has(this.playing.id));
  }

  /** The player has not touched anything for the level's delay: the waiting moods may play. */
  waiting(now: number) {
    const delay = this.settings.idleDelay;
    return delay !== null && !this.settings.reduced && now - this.lastInput >= delay;
  }

  /** A key, a click, the wheel or a mouse move: the waiting stops at once. */
  input(now: number) {
    this.lastInput = now;
    this.lookedAtPlayer = false;
    this.dozed = false;
    const id = this.playing?.id;
    if (!id || !IDLE.has(id)) return;
    if (SLEEPY.has(id) && !this.settings.reduced) this.play('wake', now);
    // S4: the player takes the robot back from the edge, a breath out.
    else if ((id === 'vertigo' || id === 'edge') && !this.settings.reduced) this.play('relief', now);
    else this.stop(now);
  }

  /**
   * A reaction (success, failure, surprise). `towards`: for a surprise, the head turn towards the
   * source (radians, relative to the body). Ignored under a stronger mood or when reduced.
   */
  react(reaction: Reaction, now: number, towards?: number) {
    if (this.settings.reduced && !ESSENTIAL.has(reaction)) return;
    // A door the player just opened does not startle: only what happens while they wait.
    if (reaction === 'surprise' && now - this.lastInput < SURPRISE_QUIET) return;
    if (priority(this.playing?.id) > priority(reaction)) return;
    // A surprise never cuts a success or a failure of the same moment.
    if (reaction === 'surprise' && this.playing && priority(this.playing.id) >= priority('surprise')) return;
    this.play(reaction, now, towards);
    if (FAILURES.has(reaction)) {
      // E3: the third failure within a minute; counted again from zero afterwards.
      this.failures = [...this.failures.filter(at => now - at < DISCOURAGING), now];
      if (this.failures.length >= 3 && !this.settings.reduced) {
        this.failures = [];
        this.discouraging = true;
      }
    } else if (reaction !== 'surprise') this.discouraging = false;
  }

  /**
   * Plays an author's gesture (a robot track or a reaction). Authored content, it plays under
   * « animations réduites » too (it may show the player something); a fall or an empty battery
   * goes first, and it replaces a success, a failure or anything weaker.
   */
  perform(gesture: GesturePlay, now: number) {
    if (priority(this.playing?.id) > priority('gesture')) return;
    this.from = { pose: this.at(now), start: now };
    this.playing = { id: 'gesture', start: now, side: 1, gesture };
  }

  /**
   * B3: the start of a level or of a saved game; the robot switches on (not under « animations
   * réduites », nor over anything stronger).
   */
  boot(now: number) {
    if (this.settings.reduced || priority(this.playing?.id) > priority('boot')) return;
    this.play('boot', now);
  }

  /** Advances the moods: ends finished animations, follows falls, the battery and the waiting. */
  update(facts: MoodFacts) {
    const { now } = facts;
    const settings = this.settings;
    const low = Boolean(facts.low) && !facts.empty;
    if (low !== this.low) {
      // Blended in and out like a mood.
      this.from = { pose: this.at(now), start: now };
      this.low = low;
    }
    // T8: also blended in and out, never under « animations réduites ».
    const incline = settings.reduced || facts.airborne || facts.empty ? 0 : facts.incline ?? 0;
    if (incline !== this.inclined) {
      this.from = { pose: this.at(now), start: now };
      this.inclined = incline;
    }
    // docs/245: up on its legs or down again, arms out or away, the body goes on from the pose shown.
    if (facts.standing !== this.standing) {
      if (this.playing) this.from = { pose: this.at(now), start: now };
      this.standing = facts.standing;
    }
    // Settings changed to reduced: drop what is no longer allowed.
    if (this.playing && settings.reduced && !ESSENTIAL.has(this.playing.id)) this.stop(now);
    // Battery empty: the robot switches off and stays so; recharged (restart): it wakes up.
    if (facts.empty) {
      if (this.playing?.id !== 'shutdown' && this.playing?.id !== 'off') this.play('shutdown', now);
      this.finish(now);
      return;
    }
    if (this.playing?.id === 'off' || this.playing?.id === 'shutdown') this.play('wake', now);
    // Falls: neck in while falling from high enough; stunned on a hard landing.
    if (facts.airborne) {
      this.peak = Math.max(this.peak ?? facts.height, facts.height);
      if (!settings.reduced && this.peak - facts.height > beyond(facts.leap, FALL_POSE) && priority(this.playing?.id) <= priority('fall') && this.playing?.id !== 'fall') this.play('fall', now);
    } else {
      if (this.peak !== undefined) {
        const drop = this.peak - facts.height;
        this.peak = undefined;
        if (this.playing?.id === 'fall') this.stop(now);
        if (!settings.reduced && drop > beyond(facts.leap, STUNNING_FALL)) this.play('dizzy', now);
        // T5: landed on a ledge higher than the floor it left.
        else if (!settings.reduced && this.floor !== undefined && facts.height - this.floor > LEDGE_RISE && priority(this.playing?.id) <= priority('proud')) this.play('proud', now);
      }
      this.floor = facts.height;
    }
    // B2: as long as a console within reach speaks; turned again if the robot turned meanwhile.
    const listening = facts.listening;
    if (this.playing?.id === 'listen' && (listening === undefined || settings.reduced || turned(listening, this.playing.towards ?? 0) > LISTEN_TURN)) this.stop(now);
    if (listening !== undefined && !settings.reduced && priority(this.playing?.id) < priority('listen')) this.play('listen', now, listening);
    // T9: while riding, the way it goes; a change of way plays again; a stronger mood goes first.
    const riding = facts.riding ?? 0;
    if (this.playing?.id === 'lift' && (riding !== this.playing.towards || settings.reduced)) this.stop(now);
    if (riding !== 0 && !settings.reduced && priority(this.playing?.id) < priority('lift')) this.play('lift', now, riding);
    // T7: as long as the effort lasts; a stronger mood plays over it, and it comes back after.
    if (this.playing?.id === 'strain' && (!facts.straining || settings.reduced)) this.stop(now);
    else if (facts.straining && !settings.reduced && priority(this.playing?.id) < priority('strain')) this.play('strain', now);
    // T6: a shock replaces anything weaker, a surprise or a running shock included (cut short, it starts again).
    if (facts.bumped && !settings.reduced && !facts.airborne && priority(this.playing?.id) <= priority('bump')) this.play('bump', now, facts.bumped === 'rear' ? -1 : 1);
    this.finish(now);
    this.wait(facts);
  }

  /** The offsets to draw now. `headYaw`: the head's current turn (a surprise aims from it). */
  pose(now: number, headYaw = 0): MoodPose {
    this.headYaw = headYaw;
    if (this.from && now - this.from.start >= MOOD_BLEND) this.from = undefined;
    return this.at(now);
  }

  /**
   * The pose at `now`, blended from the previous mood. A function of time only, never of the
   * frames drawn before: 20 and 30 Hz show the same pose at the same instant.
   */
  private at(now: number): MoodPose {
    const playing = this.playing;
    let target = playing ? moodPose(playing, now - playing.start, this.headYaw) : NEUTRAL_MOOD;
    if (playing && !playing.gesture && this.standing && this.legs) target = this.legs.standingPose(target, playing.id, now - playing.start, playing.side, playing.towards, this.standing);
    // N1: a low battery lowers the head and the neck under every mood (added, held: no frame of its own).
    if (this.low) target = { ...target, neck: target.neck + LOW_NECK, headPitch: target.headPitch + LOW_HEAD, eyes: Math.max(target.eyes, LOW_EYES) };
    // T8: on a steep slope, the head low climbing, up going down (added under every mood, held).
    if (this.inclined) target = { ...target, neck: target.neck + INCLINE_NECK, headPitch: target.headPitch - this.inclined * INCLINE_HEAD };
    if (this.from) {
      const k = (now - this.from.start) / MOOD_BLEND;
      if (k < 1) target = mix(this.from.pose, target, smooth(k));
    }
    // The neck never rises above its own height: the head must not go into a low ceiling.
    return target.neck > 0 ? { ...target, neck: 0 } : target;
  }

  /** A short text that changes whenever the drawn pose may change (the session's frame signature). */
  signature(now: number) {
    return this.animating(now) ? `${this.playing?.id ?? 'blend'}@${now.toFixed(3)}` : `${this.playing?.id ?? ''}${this.low ? '~low' : ''}${this.inclined ? `~slope${this.inclined}` : ''}`;
  }

  private play(id: MoodId, now: number, towards?: number) {
    this.from = { pose: this.at(now), start: now };
    const gesture = this.own?.(id), drawn = this.random() < 0.5 ? -1 : 1, side = this.sideOf?.(id) ?? (gesture ? 'same' : 'random');
    this.playing = { id, start: now, side: side === 'random' ? drawn : side === 'mirror' ? -1 : 1, towards, gesture, seconds: this.standing && this.legs?.standingSeconds(id) };
  }

  private stop(now: number) {
    if (!this.playing) return;
    this.from = { pose: this.at(now), start: now };
    this.playing = undefined;
  }

  private finish(now: number) {
    const playing = this.playing;
    if (!playing) return;
    const duration = playing.gesture?.seconds ?? (MOOD_DURATIONS[playing.id] && (playing.seconds ?? MOOD_DURATIONS[playing.id]));
    if (duration === undefined || now - playing.start < duration) return;
    if (this.discouraging && FAILURES.has(playing.id)) {
      // The failure shown, the discouragement follows it (blended: it starts from the hung head).
      this.discouraging = false;
      this.play('discouraged', now);
      return;
    }
    const next = AFTER[playing.id];
    if (next) {
      // A held pose continues the animation exactly: no blend needed.
      this.playing = { ...playing, id: next, start: now, seconds: undefined };
    } else {
      // An author's gesture may end away from rest (an arm still up): the robot comes back from there.
      const last = playing.gesture ? this.at(now) : undefined;
      this.playing = undefined;
      this.from = { pose: last ?? this.at(now), start: now };
    }
  }

  /**
   * The waiting ladder (docs/36 § 5), in multiples of the level's delay D: at an edge, vertigo;
   * elsewhere glances (D), a look at the player (1.5 D), sighs and taps (2 D); then dozing (3 D)
   * and sleep (4 D). Episodes are separated by still poses, so most of the time nothing is drawn.
   */
  private wait(facts: MoodFacts) {
    const delay = this.settings.idleDelay;
    if (delay === null || this.settings.reduced) return;
    const { now } = facts;
    const idle = now - this.lastInput;
    if (idle < delay) return;
    const id = this.playing?.id;
    // Something stronger is playing, or an episode is under way.
    if (id && !HELD.has(id)) return;
    if (id && priority(id) > 1) return;
    // An episode starts at its planned instant when that was within the last frame, so the pose
    // depends on time only (same at 20 and 30 Hz); later than that (after a reaction), now.
    const at = (planned: number) => (planned <= now && planned > now - 0.1 ? planned : now);
    const since = (multiple: number) => this.lastInput + multiple * delay;
    if (idle >= 4 * delay) {
      if (id !== 'sleep') {
        if (id !== 'fall-asleep') this.play('fall-asleep', at(since(4)));
        return;
      }
      if (now >= this.nextEpisode) {
        const start = at(this.nextEpisode);
        this.playing = { id: 'breathe', start, side: 1 };
        this.nextEpisode = start + 10;
      }
      return;
    }
    if (idle >= 3 * delay) {
      if (!this.dozed) {
        this.dozed = true;
        this.play('doze', at(since(3)));
      }
      return;
    }
    if (now < this.nextEpisode) return;
    const start = at(Math.max(this.nextEpisode, since(idle >= 2 * delay ? 2 : idle >= 1.5 * delay && !this.lookedAtPlayer ? 1.5 : 1)));
    // At an edge: vertigo again from time to time; the robot keeps its edge pose in between.
    if (facts.edge) {
      this.play('vertigo', start);
      this.nextEpisode = start + 6 + this.random() * 4;
      return;
    }
    if (id === 'edge') this.stop(now);
    // Perched high (no drop just ahead): looks down over the side instead of a glance.
    if (facts.perched && idle < 1.5 * delay) {
      this.play('perched', start);
      this.nextEpisode = start + 8 + this.random() * 7;
      return;
    }
    if (idle >= 1.5 * delay && !this.lookedAtPlayer) {
      this.lookedAtPlayer = true;
      this.play('look-player', start);
    } else this.play(idle >= (this.standing && this.legs ? 1.25 : 2) * delay ? this.pastime() : 'glance', start);
    this.nextEpisode = start + 8 + this.random() * 7;
  }

  /** What it does to pass the time: standing, one of seven (and sooner), never the same twice in a row. */
  private pastime(): MoodId {
    const draw = this.random();
    if (!this.standing || !this.legs) return draw < 0.5 ? 'sigh' : 'tap';
    const { any, arms } = this.legs.FIDGETS;
    const list = [...any, ...(this.standing === 'none' ? [] : arms)].filter(id => id !== this.fidget);
    return this.fidget = list[Math.floor(draw * list.length)]!;
  }

  /** Small local random sequence (xorshift): variations only, never the game. */
  private random() {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 0x100000000;
  }
}

/**
 * The reaction to a player action's result, like the sound cues (audio/cues.ts): a nod when a
 * control, a console or the gripper did what was asked, a shake of the head when it refused,
 * a little bounce for a right answer and a hung head for a wrong one.
 */
export function reactionForAction(action: { type: string; op?: string }, result: unknown, mechanism?: string): Reaction | undefined {
  switch (action.type) {
    case 'answer':
      // A false lead of Ghost (E4) puzzles rather than saddens.
      return result === 'accepted' ? 'answer' : result === 'ghost' ? 'ghost' : result === 'incorrect' ? 'wrong' : undefined;
    case 'set-step':
      return result ? undefined : 'no';
    case 'console':
      return !result ? 'no' : action.op === 'insert' ? 'yes' : undefined;
    case 'interact':
      // Pushing a block is effort, not a success to celebrate.
      return mechanism === 'push-block' ? undefined : result ? 'yes' : 'no';
    case 'throw':
      return result === 'thrown' ? undefined : 'no';
    case 'grip':
      // An object picked up: a look at it and a nod (R4); put down: a nod.
      return result === 'picked' ? 'grabbed' : result === 'placed' ? 'yes' : result === 'blocked' || result === 'empty' || result === 'heavy' || result === 'stowed' ? 'no' : undefined;
    default:
      return undefined;
  }
}

/** Changes that startle a robot standing nearby (doors, lights, lifts), by mechanism type. */
export const STARTLING = new Set(['door', 'slider', 'light', 'lamp', 'elevator']);
