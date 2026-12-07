import * as z from 'zod/mini';
import { animationCues } from './cues';

/**
 * Gestures of R-01 (docs/36 § 12): short poses of the robot's own joints made by the author — the
 * hull (height, pitch, lean, sideways shift), the two tracks, the neck and the head — played by a
 * robot track of an animation or by a reaction. Presentation only, like the robot's moods: a
 * gesture never moves the robot in the world, never changes the replay, the save or a puzzle.
 *
 * Plain data: keys at times, each giving some of the channels below (a channel a key leaves out is
 * at rest there), and optionally a sound heard as the key is reached (presentation as well). Every channel is bounded so that no gesture can push the head into the hull or a
 * ceiling, or tip the robot further than its suspension does on a step.
 */
export const GESTURE_LIMITS = { gestures: 16, keys: 16, duration: 10 } as const;

export interface GestureChannel {
  readonly id: GestureChannelId;
  readonly label: string;
  readonly unit: 'cm' | '°' | '%';
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly group: 'head' | 'hull' | 'tracks';
}

/** Channels of a key, in the author's units (centimetres and degrees). */
export const gestureChannels = [
  { id: 'yaw', label: 'Tête : tourner (gauche +)', unit: '°', min: -90, max: 90, step: 5, group: 'head' },
  { id: 'headPitch', label: 'Tête : lever (haut +)', unit: '°', min: -35, max: 35, step: 5, group: 'head' },
  { id: 'headRoll', label: 'Tête : pencher (droite +)', unit: '°', min: -25, max: 25, step: 5, group: 'head' },
  { id: 'neck', label: 'Cou : rentrer', unit: 'cm', min: -8, max: 0, step: 0.5, group: 'head' },
  /** Schema v47: the lids over the visor's two lenses (0 % open, 100 % shut). */
  { id: 'eyes', label: 'Yeux : fermer', unit: '%', min: 0, max: 100, step: 10, group: 'head' },
  { id: 'lift', label: 'Coque : hauteur', unit: 'cm', min: -3, max: 3, step: 0.5, group: 'hull' },
  { id: 'pitch', label: 'Coque : cabrer (avant +)', unit: '°', min: -8, max: 8, step: 1, group: 'hull' },
  { id: 'roll', label: 'Coque : pencher (droite +)', unit: '°', min: -8, max: 8, step: 1, group: 'hull' },
  { id: 'shift', label: 'Coque : glisser (droite +)', unit: 'cm', min: -3, max: 3, step: 0.5, group: 'hull' },
  { id: 'leftLift', label: 'Chenille gauche : lever', unit: 'cm', min: 0, max: 3, step: 0.5, group: 'tracks' },
  { id: 'leftPitch', label: 'Chenille gauche : cabrer', unit: '°', min: -6, max: 12, step: 1, group: 'tracks' },
  { id: 'rightLift', label: 'Chenille droite : lever', unit: 'cm', min: 0, max: 3, step: 0.5, group: 'tracks' },
  { id: 'rightPitch', label: 'Chenille droite : cabrer', unit: '°', min: -6, max: 12, step: 1, group: 'tracks' },
] as const satisfies readonly (Omit<GestureChannel, 'id'> & { id: string })[];

export type GestureChannelId = typeof gestureChannels[number]['id'];
export const gestureChannelIds = gestureChannels.map(channel => channel.id) as [GestureChannelId, ...GestureChannelId[]];

/** Loudness of a key's sound, in per cent (schema v49). */
export const GESTURE_VOLUME = { min: 10, max: 100, step: 10 } as const;

const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
const channelValue = (channel: typeof gestureChannels[number]) => z.optional(z.number().check(z.gte(channel.min), z.lte(channel.max)));
const pose = Object.fromEntries(gestureChannels.map(channel => [channel.id, channelValue(channel)])) as { [K in GestureChannelId]: z.ZodMiniOptional<z.ZodMiniNumber> };

/** One key pose: its time (s) and the channels it sets; how the pose is reached from the key before. */
export const gestureKeySchema = z.strictObject({
  t: z.number().check(z.gte(0), z.lte(GESTURE_LIMITS.duration)),
  ease: z.optional(z.enum(['smooth', 'linear', 'snap'])),
  /** A sound heard when the gesture reaches this key (schema v45): a whirr, a click, a chime. */
  sound: z.optional(z.enum(animationCues)),
  /** Its loudness in per cent (schema v49), 10 to 100 by tens; absent: full. Only with a sound. */
  volume: z.optional(z.int().check(z.gte(GESTURE_VOLUME.min), z.lte(GESTURE_VOLUME.max), z.multipleOf(GESTURE_VOLUME.step))),
  ...pose,
}).check(z.refine(key => key.volume === undefined || key.sound !== undefined, 'Un volume de clé va avec son son.'));

export const gestureSchema = z.strictObject({
  id,
  label: z.string().check(z.minLength(1), z.maxLength(40)),
  /** From the first key to the last, in increasing time; the robot blends in and out of it. */
  keys: z.array(gestureKeySchema).check(
    z.minLength(1), z.maxLength(GESTURE_LIMITS.keys),
    z.refine(keys => keys.every((key, k) => k === 0 || key.t > keys[k - 1]!.t), 'Les clés d’un geste vont dans l’ordre du temps, sans deux clés au même instant.'),
  ),
});

export type GestureKey = z.infer<typeof gestureKeySchema>;
export type RobotGesture = z.infer<typeof gestureSchema>;

/** Seconds a gesture lasts (its last key). */
export const gestureDuration = (gesture: Pick<RobotGesture, 'keys'>) => gesture.keys[gesture.keys.length - 1]?.t ?? 0;

/** A gesture's id from a label (lowercase, dashes), different from the ids already taken. */
export function gestureIdOf(label: string, taken: ReadonlySet<string>) {
  // Ligatures first (« œ », « æ », « ß »): NFD leaves them whole, and they would be dropped.
  const base = label.replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, '').slice(0, 48) || 'geste';
  let candidate = base;
  for (let n = 2; taken.has(candidate); n++) candidate = `${base}-${n}`;
  return candidate;
}

/** Ready-made starting points for a new gesture (the author changes them). */
export const gestureTemplates: readonly { id: string; label: string; keys: readonly GestureKey[] }[] = [
  { id: 'salut', label: 'Salut', keys: [{ t: 0 }, { t: 0.3, headRoll: 15, headPitch: 10 }, { t: 0.6, headRoll: -15, headPitch: 10 }, { t: 0.9, headRoll: 15, headPitch: 10 }, { t: 1.2 }] },
  { id: 'montre', label: 'Montre à gauche', keys: [{ t: 0 }, { t: 0.4, yaw: 60, headPitch: -10 }, { t: 1.4, yaw: 60, headPitch: -10 }, { t: 1.8 }] },
  { id: 's-incline', label: 'S’incline', keys: [{ t: 0 }, { t: 0.5, pitch: -6, neck: -4, headPitch: -25 }, { t: 1.1, pitch: -6, neck: -4, headPitch: -25 }, { t: 1.6 }] },
  { id: 'impatient', label: 'Impatient', keys: [{ t: 0 }, { t: 0.15, rightPitch: 10, rightLift: 1 }, { t: 0.3 }, { t: 0.45, rightPitch: 10, rightLift: 1 }, { t: 0.6 }, { t: 0.75, rightPitch: 10, rightLift: 1 }, { t: 0.9 }] },
  // With the eyes (v47): a wink, and nodding off then waking with a start.
  { id: 'clin-d-oeil', label: 'Clin d’œil', keys: [{ t: 0 }, { t: 0.2, headRoll: 10, eyes: 100 }, { t: 0.4, headRoll: 10 }, { t: 0.7 }] },
  { id: 's-assoupit', label: 'S’assoupit', keys: [{ t: 0 }, { t: 0.8, neck: -3, headPitch: -20, eyes: 70 }, { t: 1.6, neck: -5, headPitch: -30, eyes: 100 }, { t: 1.8, ease: 'snap', lift: 1, headPitch: 5 }, { t: 2.2 }] },
];

/**
 * Commands on the gestures of a room (pure, each returns a new list or a reason it cannot). The
 * list is never left empty in the document: no gesture, no `gestures` key.
 */
type Gestures = readonly RobotGesture[] | undefined;

/** A new gesture from a template (or a still pose), with a free id. */
export function addGesture(gestures: Gestures, template: typeof gestureTemplates[number] | undefined, label?: string): { gestures: RobotGesture[]; id: string } | string {
  const list = gestures ?? [];
  if (list.length >= GESTURE_LIMITS.gestures) return `Une salle a au plus ${GESTURE_LIMITS.gestures} gestes.`;
  const name = (label ?? template?.label ?? 'Geste').slice(0, 40);
  const id = gestureIdOf(name, new Set(list.map(gesture => gesture.id)));
  const keys = template ? template.keys.map(key => ({ ...key })) : [{ t: 0 }, { t: 0.5, headPitch: 15 }, { t: 1 }];
  return { gestures: [...list, { id, label: name, keys }], id };
}

/** Replaces a gesture (its keys kept in time order); the result is checked against the schema. */
export function updateGesture(gestures: Gestures, id: string, change: (gesture: RobotGesture) => RobotGesture): RobotGesture[] | string {
  const list = gestures ?? [];
  const index = list.findIndex(gesture => gesture.id === id);
  if (index < 0) return 'Ce geste n’existe plus.';
  const next = change(list[index]!);
  const sorted = { ...next, keys: [...next.keys].sort((a, b) => a.t - b.t) };
  const checked = gestureSchema.safeParse(sorted);
  if (!checked.success) return checked.error.issues[0]?.message ?? 'Geste refusé.';
  return list.map((gesture, k) => (k === index ? sorted : gesture));
}

/** Where a gesture is used: robot tracks of animations and reactions (steps « robot »). */
export function gestureUses(room: { readonly animations?: { readonly clips: readonly { readonly label: string; readonly tracks: readonly { readonly type: string; readonly actions?: readonly { readonly do: string; readonly gesture?: string }[] }[] }[] } | undefined; readonly reactions?: readonly { readonly label?: string; readonly id: string }[] | undefined }, id: string): string[] {
  const uses: string[] = [];
  for (const clip of room.animations?.clips ?? []) {
    for (const track of clip.tracks) if (track.type === 'robot' && track.actions?.some(action => action.do === 'gesture' && action.gesture === id)) uses.push(`animation « ${clip.label} »`);
  }
  for (const reaction of room.reactions ?? []) {
    if (JSON.stringify(reaction).includes(`"gesture":"${id}"`)) uses.push(`réaction « ${reaction.label ?? reaction.id} »`);
  }
  return uses;
}

/** A key added after `index`: the same pose, a little later (or before the next key). */
export function insertGestureKey(gesture: RobotGesture, index: number): { gesture: RobotGesture; index: number } | string {
  if (gesture.keys.length >= GESTURE_LIMITS.keys) return `Un geste a au plus ${GESTURE_LIMITS.keys} clés.`;
  const from = gesture.keys[index] ?? gesture.keys[gesture.keys.length - 1]!;
  const next = gesture.keys[index + 1];
  const t = next ? (from.t + next.t) / 2 : Math.min(GESTURE_LIMITS.duration, from.t + 0.4);
  if (t <= from.t || (next && t >= next.t)) return 'Plus de place pour une clé ici.';
  const keys = [...gesture.keys];
  keys.splice(index + 1, 0, { ...from, t: Math.round(t * 100) / 100 });
  return { gesture: { ...gesture, keys }, index: index + 1 };
}

/**
 * A copy of a gesture, named « … (copie) », placed after it: the start of a variant. Its keys,
 * sounds included, are the same.
 */
export function duplicateGesture(gestures: Gestures, id: string): { gestures: RobotGesture[]; id: string } | string {
  const list = gestures ?? [];
  const source = list.find(gesture => gesture.id === id);
  if (!source) return 'Ce geste n’existe plus.';
  if (list.length >= GESTURE_LIMITS.gestures) return `Une salle a au plus ${GESTURE_LIMITS.gestures} gestes.`;
  const label = `${source.label.slice(0, 32)} (copie)`;
  const copy = { id: gestureIdOf(label, new Set(list.map(gesture => gesture.id))), label, keys: source.keys.map(key => ({ ...key })) };
  const index = list.indexOf(source);
  return { gestures: [...list.slice(0, index + 1), copy, ...list.slice(index + 1)], id: copy.id };
}

/** Channels exchanged by a left-right mirror, and those whose sign turns (all bounds are symmetric). */
const MIRROR_SWAP = [['leftLift', 'rightLift'], ['leftPitch', 'rightPitch']] as const;
const MIRROR_SIGN = ['yaw', 'headRoll', 'roll', 'shift'] as const;

/** A key seen in a mirror: left becomes right (head turned and leaning the other way, tracks swapped). */
export function mirrorKey(key: GestureKey): GestureKey {
  const next: GestureKey = { ...key };
  for (const id of MIRROR_SIGN) if (key[id] !== undefined && key[id] !== 0) next[id] = -key[id]!; else delete next[id];
  for (const [a, b] of MIRROR_SWAP) {
    delete next[a];
    delete next[b];
    if (key[b] !== undefined) next[a] = key[b];
    if (key[a] !== undefined) next[b] = key[a];
  }
  return next;
}

/** The gesture's label seen in a mirror: « gauche » and « droite » exchanged. */
export function mirrorLabel(label: string) {
  const swapped = label.replace(/gauche|droite/gi, word => {
    const other = word.toLowerCase() === 'gauche' ? 'droite' : 'gauche';
    return word[0] === word[0]!.toUpperCase() ? other[0]!.toUpperCase() + other.slice(1) : other;
  });
  return swapped;
}

/** The whole gesture mirrored left to right (same times, sounds and arrivals). */
export function mirrorGesture(gesture: RobotGesture): RobotGesture {
  return { ...gesture, keys: gesture.keys.map(mirrorKey) };
}

/**
 * The gesture played faster or slower: every key's time scaled so that the last key falls at
 * `duration` seconds (rounded to the hundredth). Refused when two keys would meet.
 */
export function retimeGesture(gesture: RobotGesture, duration: number): RobotGesture | string {
  const length = gestureDuration(gesture);
  if (!(length > 0)) return 'Un geste d’une seule clé à 0 s n’a pas de durée à changer : ajoutez une clé.';
  if (!(duration > 0) || duration > GESTURE_LIMITS.duration) return `La durée d’un geste va de 0,01 à ${GESTURE_LIMITS.duration} s.`;
  const factor = duration / length;
  const keys = gesture.keys.map(key => ({ ...key, t: Math.round(key.t * factor * 100) / 100 }));
  if (keys.some((key, k) => k > 0 && key.t <= keys[k - 1]!.t)) return 'Trop court : deux clés se rejoindraient (au centième de seconde).';
  return { ...gesture, keys };
}

/** The pose of a key alone (its channels, without time, arrival or sound): what « Copier la pose » keeps. */
export function keyPose(key: GestureKey): Partial<Record<GestureChannelId, number>> {
  const pose: Partial<Record<GestureChannelId, number>> = {};
  for (const id of gestureChannelIds) if (key[id] !== undefined && key[id] !== 0) pose[id] = key[id];
  return pose;
}

/** A key given a pose: its channels replaced by `pose` (an empty pose is rest), time, arrival and sound kept. */
export function withPose(key: GestureKey, pose: Partial<Record<GestureChannelId, number>>): GestureKey {
  const next: GestureKey = { ...key };
  for (const id of gestureChannelIds) delete next[id];
  return { ...next, ...keyPose(pose as GestureKey) };
}

/** A part of R-01 grabbed in the view by « Poser » (docs/36 § 12.7). */
export type PosePart = 'head' | 'hull' | 'left' | 'right';

/**
 * Channels moved by a drag on each part, per pixel of the drag (screen right and screen up;
 * `right` already turned to R-01's own right by the caller): the first pair, then the second
 * (Maj held). A pixel's worth stays well under each channel's step, so the drag feels fine.
 */
type PoseMove = readonly [channel: GestureChannelId, perPixel: number, along: 'right' | 'up'];
const POSE_DRAG: Record<PosePart, readonly [first: readonly PoseMove[], second: readonly PoseMove[]]> = {
  // Head: right turns it right (yaw left +), up lifts it; Maj: right leans it right, down retracts the neck.
  head: [[['yaw', -0.5, 'right'], ['headPitch', 0.25, 'up']], [['headRoll', 0.25, 'right'], ['neck', 0.04, 'up']]],
  // Hull: up raises it, right leans it right; Maj: up raises the front, right slides it right.
  hull: [[['lift', 0.03, 'up'], ['roll', 0.08, 'right']], [['pitch', 0.08, 'up'], ['shift', 0.03, 'right']]],
  // A track: up lifts it; Maj: up raises its front.
  left: [[['leftLift', 0.03, 'up']], [['leftPitch', 0.12, 'up']]],
  right: [[['rightLift', 0.03, 'up']], [['rightPitch', 0.12, 'up']]],
};

/**
 * « Poser » (docs/36 § 12.7): the key `key` after a drag of `right` and `up` pixels on `part`
 * of R-01 in the view, from the key as it was at the press (pure). Each channel moved goes from its
 * value at the press, to its step, within its bounds; a channel back at 0 is removed (at rest).
 * The other channels, the instant, the arrival and the sound stay.
 */
export function dragPose(key: GestureKey, part: PosePart, right: number, up: number, second = false): GestureKey {
  const next: GestureKey = { ...key };
  for (const [id, perPixel, along] of POSE_DRAG[part][second ? 1 : 0]) {
    const channel = gestureChannels.find(entry => entry.id === id)!;
    const raw = (key[id] ?? 0) + perPixel * (along === 'right' ? right : up);
    const stepped = Math.round(raw / channel.step) * channel.step;
    const value = Math.round(Math.min(channel.max, Math.max(channel.min, stepped)) * 100) / 100;
    if (value === 0) delete next[id];
    else next[id] = value;
  }
  return next;
}

/**
 * A key with one channel set from the curves (docs/36 § 12.7): `value` taken to the channel's step
 * (`fine`: a tenth of it) and within its bounds; at 0 the channel is removed (at rest). The other
 * channels, the instant, the arrival and the sound stay. Pure.
 */
export function setKeyChannel(key: GestureKey, id: GestureChannelId, value: number, fine = false): GestureKey {
  const channel = gestureChannels.find(entry => entry.id === id)!;
  const step = fine ? channel.step / 10 : channel.step;
  const stepped = Number.isFinite(value) ? Math.round(value / step) * step : 0;
  const clamped = Math.round(Math.min(channel.max, Math.max(channel.min, stepped)) * 100) / 100 || 0;
  const next: GestureKey = { ...key };
  if (clamped === 0) delete next[id];
  else next[id] = clamped;
  return next;
}
