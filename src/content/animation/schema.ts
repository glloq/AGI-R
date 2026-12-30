import * as z from 'zod/mini';
import { DRAWN, easings, turns, type DrawnCurve } from './easing';
import { propertyIds } from './properties';
import { animationCues } from './cues';
import { zPetGestures } from '../z-pet';
import { GESTURE_LIMITS, gestureSchema } from './gesture';

/**
 * Animation data of a room (room schema v25): clips made of tracks, and virtual cameras. Plain
 * JSON, no function, no script path: a track names a property of the registry (properties.ts), a
 * behaviour of the library (behaviours.ts) or a closed list of actions. Cross references (targets,
 * clips, cameras, signals) are checked with the room by validate.ts.
 */
const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const int = (min: number, max: number) => z.int().check(z.gte(min), z.lte(max));
const text = (min: number, max: number) => z.string().check(z.minLength(min), z.maxLength(max));
const list = <T extends z.core.SomeType>(item: T, min: number, max: number) => z.array(item).check(z.minLength(min), z.maxLength(max));
const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
const color = z.string().check(z.regex(/^#[0-9a-f]{6}$/i));
const coordinate = num(-100, 100);
const point = z.tuple([coordinate, coordinate, coordinate]);

export const ANIMATION_LIMITS = { clips: 64, tracks: 32, keys: 256, targets: 32, cameras: 16, duration: 600, sub: 4 } as const;
const time = num(0, ANIMATION_LIMITS.duration);

const value = z.union([z.number(), z.boolean(), color, list(z.number(), 2, 3)]);
const easing = z.enum(easings);
/** How a key is reached: a named interpolation, or a curve drawn by the author (docs/227). */
export const easeShape = z.union([easing, list(z.tuple([num(0.001, 0.999), num(DRAWN.low, DRAWN.high)]), 1, DRAWN.points).check(
  z.refine((points: DrawnCurve) => points.every((point, index) => !index || point[0] > points[index - 1]![0]), 'Courbe dessinée : les points avancent dans le temps.'))]);

/** One key: time (s), value, and how the value is reached from the previous key. */
const key = z.strictObject({ t: time, v: value, ease: z.optional(easeShape) });

/** Phase shift between the targets of one track, so a row of lamps does not move as one. */
const stagger = z.strictObject({
  /** `fixed`: one step more per target; `progressive`: growing steps; `alternate`: every other target; `random`: deterministic draw. */
  mode: z.enum(['fixed', 'progressive', 'alternate', 'random']),
  step: num(0, 60),
  seed: z.optional(int(0, 65535)),
});

const common = {
  id,
  label: z.optional(text(1, 60)),
  /** A muted track is kept but not played. */
  enabled: z._default(z.boolean(), true),
  /** When a clip has solo tracks, only they play. */
  solo: z.optional(z.literal(true)),
  /** The Studio refuses to edit a locked track. */
  locked: z.optional(z.literal(true)),
  /** Free group name: tracks of one group fold together in the timeline. */
  group: z.optional(text(1, 40)),
};

const targets = list(id, 1, ANIMATION_LIMITS.targets);
const param = z.union([z.number(), z.boolean(), z.string().check(z.maxLength(32)), list(z.number(), 2, 3)]);

/** Robot moods a track may ask for (presentation only; names of runtime/robot-mood.ts). */
/**
 * Moods an animation or a reaction may ask of R-01 (docs/36 § 6). The first six from the start;
 * the others since v50: false lead, object picked up, discouraged, shock, ledge reached, out of
 * reach, start-up, relief, curiosity, fear.
 */
export const animationMoods = ['yes', 'no', 'answer', 'wrong', 'surprise', 'victory', 'ghost', 'grabbed', 'discouraged', 'bump', 'proud', 'reach', 'boot', 'relief', 'curious', 'fear'] as const;
/** Sound cues a track may play (names of audio/cues.ts). */
export { animationCues } from './cues';

const otherwise = z._default(z.enum(['continue', 'stop']), 'continue');

const event = z.discriminatedUnion('do', [
  z.strictObject({ t: time, do: z.literal('sound'), cue: z.enum(animationCues) }),
  z.strictObject({ t: time, do: z.enum(['play', 'stop', 'pause', 'resume', 'reset']), clip: id }),
  z.strictObject({ t: time, do: z.literal('react'), mood: z.enum(animationMoods) }),
  /** What a Z-PET this clip moves says then: the words of one of its gestures (docs/238 § 8). */
  z.strictObject({ t: time, do: z.literal('voice'), says: z.enum(zPetGestures) }),
  /** The clip holds at `t` until the signal of `signal` has `value`; after `timeout` seconds it goes on or stops. */
  z.strictObject({ t: time, do: z.literal('wait'), signal: id, value: z._default(z.boolean(), true), timeout: z.optional(num(0.1, 600)), otherwise }),
  /** The clip holds at `t` until clip `clip` is done. */
  z.strictObject({ t: time, do: z.literal('wait-clip'), clip: id, timeout: z.optional(num(0.1, 600)), otherwise }),
]);

/**
 * High-level actions of R-01 in a cinematic. Each goes through the robot's real capabilities
 * (drive, neck, lamp, jump, gripper): nothing teleports it. An action that takes time holds the
 * clip until it is done; blocked or impossible, it ends after `timeout` and the clip goes on or stops.
 */
const robotShapes = [
  { do: z.literal('goto'), to: z.tuple([coordinate, coordinate]), timeout: z._default(num(0.5, 120), 12), otherwise },
  { do: z.literal('turn'), heading: num(-360, 360), timeout: z._default(num(0.5, 60), 6), otherwise },
  { do: z.literal('look'), yaw: num(-180, 180), pitch: num(-90, 90) },
  { do: z.literal('head'), direction: z.enum(['up', 'down']), steps: z._default(int(1, 12), 1) },
  { do: z.literal('jump'), power: z._default(num(0, 1), 0) },
  { do: z.literal('lamp'), on: z.boolean() },
  { do: z.literal('interact'), entity: id },
  { do: z.literal('grip') },
  { do: z.literal('react'), mood: z.enum(animationMoods) },
  /** An author's gesture of the room (`animations.gestures`, docs/36 § 12): presentation only, it never holds the clip. */
  { do: z.literal('gesture'), gesture: id },
  /**
   * A trainee's straitjacket (lot ROBOT-3) taken off (`on: false`) or put back (lot SORTIE-1, greg's
   * note 44): the gripper follows. Instant, it never holds the clip.
   */
  { do: z.literal('straitjacket'), on: z.boolean() },
  /**
   * Gestures of the straitjacket (lot SORTIE-3, greg's unboxing scene): pulled in vain (it stretches
   * and snaps back), taken off by `part` of `entity` (it follows that part; the gripper comes back),
   * let go (it falls and is gone). Instant, they never hold the clip.
   */
  /** `hard`: the good pull (SORTIE-5): three heaves, stretched twice as far; `jacket-take` ends it, or it snaps back.
   * `part` of `entity` (empty: nothing) pulls: the cloth it holds goes exactly where that goes, whatever R-01 does (SORTIE-6). */
  { do: z.literal('jacket-tug'), hard: z._default(z.boolean(), false), entity: z._default(text(0, 64), ''), part: z._default(text(0, 64), '') },
  { do: z.literal('jacket-take'), entity: id, part: text(1, 64) },
  /**
   * `rest`: the height it comes to lie at (world, m: the bottom of a bin); 0, it falls and is gone
   * (SORTIE-4). `into`: the object it is thrown into, in a high arc (SORTIE-5); empty, it just falls.
   */
  { do: z.literal('jacket-drop'), rest: z._default(num(0, 50), 0), into: z._default(text(0, 64), '') },
  /** The arms brought out or stowed, as the player does with R (SORTIE-4); refused while the straitjacket is on. */
  { do: z.literal('arms'), out: z.boolean() },
  /**
   * R-01 turned by what carries it (lot SORTIE-3: a turntable): to `heading` (degrees, the world's
   * heading, the shortest way, whatever way it came on) in `seconds` along `ease`, its place turning
   * around `about` (x, z). `centre`: it also slides until it stands right on `about` (what holds it
   * pushes it into place, SORTIE-4). Drives nothing, never holds the clip.
   */
  { do: z.literal('carried'), heading: num(-360, 360), seconds: num(0.1, 30), ease: z._default(easing, 'ease-in-out'), about: z.tuple([coordinate, coordinate]), centre: z._default(z.boolean(), false) },
] as const;
const robotAction = z.discriminatedUnion('do', robotShapes.map(shape => z.strictObject({ t: time, ...shape })) as unknown as [z.ZodMiniObject, ...z.ZodMiniObject[]]) as unknown as z.ZodMiniType<RobotActionAt>;
/** The same actions without a time: one action of R-01 in a reaction (docs/46 § 6.8). */
export const robotCommandSchema = z.discriminatedUnion('do', robotShapes.map(shape => z.strictObject(shape)) as unknown as [z.ZodMiniObject, ...z.ZodMiniObject[]]) as unknown as z.ZodMiniType<RobotCommand>;
type ShapeOf<S> = { [K in keyof S]: S[K] extends z.core.SomeType ? z.infer<S[K]> : never };
export type RobotCommand = { [I in keyof typeof robotShapes]: ShapeOf<(typeof robotShapes)[I]> }[number];
type RobotActionAt = RobotCommand & { t: number };

const viewFields = {
  /** In the room; from the thing the camera rides with while `ride` names one. */
  position: point,
  /** Point looked at; ignored while `follow` names something to look at. */
  target: point,
  /** Looks at this entity (its current position), or at the robot. */
  follow: z.optional(z.union([z.literal('robot'), id])),
  /** Moves with this entity, or with the robot (docs/144): `position` is then measured from it. */
  ride: z.optional(z.union([z.literal('robot'), id])),
  /** `target` is a point of the room to keep in the centre: moving or carrying the camera leaves it there. */
  pin: z.optional(z.literal(true)),
  fov: z._default(num(15, 100), 55),
  /** Roll around the line of sight, in degrees. */
  roll: z._default(num(-180, 180), 0),
  /** The camera turns around what it looks at, in degrees per second (0: fixed). */
  orbit: z._default(num(-360, 360), 0),
};
/** Where a camera stands and what it looks at: a virtual camera, or the moving camera at one key. */
export const cameraViewSchema = z.strictObject(viewFields);

export const trackSchema = z.discriminatedUnion('type', [
  /** Keys of one registry property on one or several entities (a state track uses `step` keys). */
  z.strictObject({
    ...common, type: z.literal('keys'), targets, property: z.enum(propertyIds),
    keys: list(key, 1, ANIMATION_LIMITS.keys),
    /** `add`: adds to the tracks below instead of replacing them (numbers and vectors only). */
    blend: z.optional(z.enum(['replace', 'add'])),
    /** Angles: how each key is reached (`slerp` turns the three axes together by the shortest rotation). */
    turn: z.optional(z.enum([...turns, 'slerp'])),
    /** Rotation and scale: pivot as an offset from the entity centre, in metres. */
    pivot: z.optional(point),
    /** Positions: `smooth` rounds the path through the keys (Catmull-Rom). */
    path: z.optional(z.enum(['linear', 'smooth'])),
    /** `model.part` only: the part or clip of the imported model. */
    part: z.optional(text(1, 64)),
    stagger: z.optional(stagger),
  }),
  /** A behaviour of the library evaluated from time alone (flicker, spin, pulse…), between `start` and `end`. */
  z.strictObject({
    ...common, type: z.literal('behaviour'), targets, property: z.enum(propertyIds), behaviour: id,
    params: z._default(z.record(z.string().check(z.regex(/^[a-z][a-zA-Z0-9]{0,23}$/)), param), {}),
    start: z._default(time, 0), end: z.optional(time),
    blend: z.optional(z.enum(['replace', 'add'])),
    pivot: z.optional(point),
    part: z.optional(text(1, 64)),
    stagger: z.optional(stagger),
  }),
  /** A named signal of the clip, read in the signal graph by an « état / valeur d’animation » block. */
  z.strictObject({
    ...common, type: z.literal('signal'), channel: id, kind: z.enum(['boolean', 'number']),
    keys: list(z.strictObject({ t: time, v: z.union([z.boolean(), num(-1e6, 1e6)]), ease: z.optional(easeShape) }), 1, ANIMATION_LIMITS.keys),
  }),
  z.strictObject({ ...common, type: z.literal('events'), events: list(event, 1, 64) }),
  /**
   * Shots of the cinematic camera: at `t` the picture is the view of `camera`, reached by `ease`
   * (`step`: cut). `view`: the camera was moved there for this key (docs/144), its own place stays.
   * `path`: `flow` goes through the keys without stopping (`ease` then only tells the cuts).
   */
  z.strictObject({
    ...common, type: z.literal('camera'),
    shots: list(z.strictObject({ t: time, camera: id, ease: z.optional(easeShape), view: z.optional(cameraViewSchema) }), 1, 32),
    path: z._default(z.enum(['linear', 'smooth', 'flow']), 'linear'),
  }),
  z.strictObject({ ...common, type: z.literal('robot'), actions: list(robotAction, 1, 32) }),
  /** Another clip played inside this one from `at`, `speed` times faster, `repeat` times. */
  z.strictObject({ ...common, type: z.literal('sub'), clip: id, at: z._default(time, 0), speed: z._default(num(0.05, 8), 1), repeat: z._default(int(1, 64), 1) }),
]);

export const clipSchema = z.strictObject({
  id,
  label: text(1, 60),
  /** Folder of the Studio library. */
  folder: z.optional(text(1, 40)),
  /** What a character uses it for (docs/238), as « Personnages » and its sheet sort them; absent: read from what starts it. */
  role: z.optional(z.enum(['move', 'action', 'reaction', 'behaviour'])),
  /** The mode of the character it is made for (docs/238 § 4), as « Personnages » sorts them; absent: any. */
  mode: z.optional(text(1, 30)),
  /** The character it was made for (`@robot`: R-01), as long as it has no track that says it. */
  owner: z.optional(text(1, 80)),
  duration: num(0.05, ANIMATION_LIMITS.duration),
  /** Seconds before the first play starts. */
  delay: z._default(time, 0),
  speed: z._default(num(0.05, 8), 1),
  loop: z._default(z.enum(['none', 'loop', 'ping-pong']), 'none'),
  /** Number of plays of a looping clip; absent: endless. */
  repeat: z.optional(int(1, 9999)),
  /** At the end: `hold` keeps the last values, `reset` gives back the values of the room. */
  end: z._default(z.enum(['hold', 'reset']), 'hold'),
  /** Starts with the level. */
  autoplay: z._default(z.boolean(), false),
  /**
   * Where R-01 is supposed to be when the clip starts (v54, docs/39 § 10.3), for the Studio only:
   * its route, reach and blocked legs are drawn and checked from there. Absent: the room's start,
   * heading 0°. The game never reads it: R-01 starts from wherever it is.
   */
  robotFrom: z.optional(z.strictObject({ at: z.tuple([coordinate, coordinate]), heading: z._default(num(-360, 360), 0) })),
  /** Shift of the starting time (seconds into the clip), to desynchronise copies. */
  phase: z._default(time, 0),
  /** Two clips writing one property: the higher priority wins, then the last started. */
  priority: z._default(int(-10, 10), 0),
  /** Joints: seconds taken to come from the pose before, and to give it back (docs/238 § 6); absent: at once. */
  fade: z.optional(num(0, 2)),
  /**
   * Clips of one `group` never play together. Starting one while another plays: `interrupt` stops
   * the other, `refuse` ignores the start, `queue` starts when the other is done.
   */
  exclusive: z.optional(z.strictObject({ group: id, policy: z._default(z.enum(['interrupt', 'refuse', 'queue']), 'interrupt') })),
  /**
   * Cinematic: while the clip plays, the player's controls are locked (`move`: driving and
   * actions; `all`: the camera too). `skippable`: the player may jump to its end.
   */
  cinematic: z.optional(z.strictObject({ lock: z._default(z.enum(['none', 'move', 'all']), 'move'), skippable: z._default(z.boolean(), false) })),
  markers: z.optional(list(z.strictObject({ t: time, label: text(1, 40) }), 1, 32)),
  tracks: list(trackSchema, 0, ANIMATION_LIMITS.tracks),
});

/** A virtual camera: data only. The game always renders with its single camera. */
export const cameraSchema = z.strictObject({ id, label: text(1, 60), ...viewFields });

export const animationsSchema = z.strictObject({
  clips: z._default(list(clipSchema, 0, ANIMATION_LIMITS.clips), []),
  cameras: z._default(list(cameraSchema, 0, ANIMATION_LIMITS.cameras), []),
  /** Gestures of R-01 made by the author (room schema v48, docs/36 § 12). */
  gestures: z.optional(list(gestureSchema, 1, GESTURE_LIMITS.gestures)),
});

export type Animations = z.infer<typeof animationsSchema>;
export type AnimationClip = z.infer<typeof clipSchema>;
export type AnimationTrack = z.infer<typeof trackSchema>;
export type CameraView = z.infer<typeof cameraViewSchema>;
export type AnimationCamera = z.infer<typeof cameraSchema>;
export type TrackOf<K extends AnimationTrack['type']> = Extract<AnimationTrack, { type: K }>;
export type AnimationEvent = TrackOf<'events'>['events'][number];
export type RobotAction = TrackOf<'robot'>['actions'][number];
export type Stagger = z.infer<typeof stagger>;

/**
 * Version of the exchange file of the Studio library (clips, cameras and gestures of R-01 exported
 * on their own). v2 (2026-12-06) adds `gestures`: the gestures the exported clips play, or a gesture
 * exported alone. A v1 file (clips and cameras) is still read as it is: no gesture.
 */
export const ANIMATION_LIBRARY_VERSION = 2;
export const animationLibrarySchema = z.strictObject({
  kind: z.literal('agi-r-animations'),
  version: z.union([z.literal(1), z.literal(ANIMATION_LIBRARY_VERSION)]),
  clips: list(clipSchema, 0, ANIMATION_LIMITS.clips),
  cameras: z._default(list(cameraSchema, 0, ANIMATION_LIMITS.cameras), []),
  gestures: z._default(list(gestureSchema, 0, GESTURE_LIMITS.gestures), []),
});
export type AnimationLibrary = z.infer<typeof animationLibrarySchema>;
