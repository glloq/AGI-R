import { ARM_CHANNELS, GESTURE_LIMITS, LEG_CHANNELS, gestureChannelIds, gestureChannels, gestureDuration, gestureSchema, type GestureChannelId, type GestureKey, type RobotGesture } from './gesture';

/**
 * Editing of R-01's gestures (docs/36 § 12) for the Studio: templates, commands on a room's
 * gesture list, mirror, retiming and pose dragging. Kept apart from `gesture.ts` (schema, channels,
 * duration), which the game reads: the game never loads these (budget DP8).
 */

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
  // With the eyes (v51): a wink, and nodding off then waking with a start.
  { id: 'clin-d-oeil', label: 'Clin d’œil', keys: [{ t: 0 }, { t: 0.2, headRoll: 10, eyes: 100 }, { t: 0.4, headRoll: 10 }, { t: 0.7 }] },
  // With the arms and the legs (docs/202), in the tall tank and standing; the feet, standing.
  { id: 'coucou', label: 'Coucou de la main', keys: [{ t: 0 }, { t: 0.5, rightRaise: 115, rightOpen: 20, rightElbow: 25, headRoll: 8 }, { t: 0.75, rightRaise: 115, rightOpen: 60, rightElbow: 25, headRoll: 8 }, { t: 1, rightRaise: 115, rightOpen: 20, rightElbow: 25, headRoll: 8 }, { t: 1.25, rightRaise: 115, rightOpen: 60, rightElbow: 25, headRoll: 8 }, { t: 1.8 }] },
  { id: 'victoire', label: 'Bras en l’air', keys: [{ t: 0 }, { t: 0.25, knees: 30 }, { t: 0.6, leftRaise: 165, rightRaise: 165, leftHand: 60, rightHand: 60, headPitch: 15 }, { t: 1.4, leftRaise: 165, rightRaise: 165, leftHand: 60, rightHand: 60, headPitch: 15 }, { t: 2 }] },
  { id: 's-accroupit', label: 'S’accroupit', keys: [{ t: 0 }, { t: 0.7, knees: 90, headPitch: -15 }, { t: 1.6, knees: 90, headPitch: -15 }, { t: 2.3 }] },
  { id: 'marche', label: 'Marche sur place', keys: [{ t: 0 }, { t: 0.3, leftFoot: 7, rightRaise: 35, leftRaise: -25 }, { t: 0.6 }, { t: 0.9, rightFoot: 7, leftRaise: 35, rightRaise: -25 }, { t: 1.2 }, { t: 1.5, leftFoot: 7, rightRaise: 35, leftRaise: -25 }, { t: 1.8 }, { t: 2.1, rightFoot: 7, leftRaise: 35, rightRaise: -25 }, { t: 2.4 }] },
  // For the humanoid (docs/245): the whole body, from the feet to the hands.
  { id: 'danse', label: 'Danse', keys: [{ t: 0 }, { t: 0.4, roll: 7, knees: 25, leftFoot: 6, leftRaise: 120, leftOpen: 30, rightRaise: 20, rightElbow: 80, headRoll: -10 }, { t: 0.8, roll: -7, knees: 25, rightFoot: 6, rightRaise: 120, rightOpen: 30, leftRaise: 20, leftElbow: 80, headRoll: 10 }, { t: 1.2, roll: 7, knees: 25, leftFoot: 6, leftRaise: 120, leftOpen: 30, rightRaise: 20, rightElbow: 80, headRoll: -10 }, { t: 1.6, roll: -7, knees: 25, rightFoot: 6, rightRaise: 120, rightOpen: 30, leftRaise: 20, leftElbow: 80, headRoll: 10 }, { t: 2, lift: 1.5, pitch: 5, leftRaise: 160, rightRaise: 160, leftHand: 100, rightHand: 100, headPitch: 15 }, { t: 2.6 }] },
  { id: 'reverence', label: 'Révérence', keys: [{ t: 0 }, { t: 0.4, lift: 1, leftOpen: 60, leftRaise: 30, rightRaise: 45, rightElbow: 90 }, { t: 1, pitch: -8, knees: 45, headPitch: -30, leftOpen: 80, leftRaise: 20, rightRaise: 40, rightElbow: 100 }, { t: 1.6, pitch: -8, knees: 45, headPitch: -30, leftOpen: 80, leftRaise: 20, rightRaise: 40, rightElbow: 100 }, { t: 2.4 }] },
  { id: 'hausse-les-epaules', label: 'Hausse les épaules', keys: [{ t: 0 }, { t: 0.35, lift: 1.5, headRoll: 12, leftRaise: 35, rightRaise: 35, leftOpen: 50, rightOpen: 50, leftElbow: 60, rightElbow: 60, leftHand: 100, rightHand: 100 }, { t: 0.9, lift: 1.5, headRoll: 12, leftRaise: 35, rightRaise: 35, leftOpen: 50, rightOpen: 50, leftElbow: 60, rightElbow: 60, leftHand: 100, rightHand: 100 }, { t: 1.4 }] },
  { id: 'montre-devant', label: 'Montre devant lui', keys: [{ t: 0 }, { t: 0.4, pitch: -5, knees: 10, headPitch: 5, rightRaise: 90, rightElbow: -30, rightReach: 5 }, { t: 0.7, pitch: -7, knees: 10, headPitch: 5, rightRaise: 90, rightElbow: -30, rightReach: 10 }, { t: 1.3, pitch: -7, knees: 10, headPitch: 5, rightRaise: 90, rightElbow: -30, rightReach: 10 }, { t: 1.8 }] },
  { id: 'coup-de-pied', label: 'Coup de pied', keys: [{ t: 0 }, { t: 0.35, roll: -4, knees: 15, rightStep: -6, rightFoot: 4, leftRaise: 40, leftOpen: 30 }, { t: 0.5, ease: 'snap', roll: -4, pitch: 5, rightStep: 10, rightFoot: 10, rightRaise: -30, leftRaise: 60, leftOpen: 40 }, { t: 0.8, roll: -4, pitch: 5, rightStep: 10, rightFoot: 10, rightRaise: -30, leftRaise: 60, leftOpen: 40 }, { t: 1.3 }] },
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
  if (list.length >= GESTURE_LIMITS.gestures) return `Un niveau a au plus ${GESTURE_LIMITS.gestures} gestes.`;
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
  if (list.length >= GESTURE_LIMITS.gestures) return `Un niveau a au plus ${GESTURE_LIMITS.gestures} gestes.`;
  const label = `${source.label.slice(0, 32)} (copie)`;
  const copy = { id: gestureIdOf(label, new Set(list.map(gesture => gesture.id))), label, keys: source.keys.map(key => ({ ...key })) };
  const index = list.indexOf(source);
  return { gestures: [...list.slice(0, index + 1), copy, ...list.slice(index + 1)], id: copy.id };
}

/** Channels exchanged by a left-right mirror, and those whose sign turns (all bounds are symmetric). */
const MIRROR_SWAP = gestureChannelIds.filter(id => id.startsWith('left')).map(id => [id, id.replace('left', 'right') as GestureChannelId] as const);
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

/** One arm of a key given to the other, seen in a mirror (« Pareil à droite »). */
export function copyArm(key: GestureKey, from: 'left' | 'right'): GestureKey {
  const next: GestureKey = { ...key };
  for (const id of ARM_CHANNELS) {
    if (!id.startsWith(from)) continue;
    const other = id.replace(from, from === 'left' ? 'right' : 'left') as GestureChannelId;
    if (key[id]) next[other] = key[id];
    else delete next[other];
  }
  return next;
}

/** The form of R-01 that shows what a gesture does: standing for its feet, the head up for its arms and knees. */
export function gestureForm(gesture: Pick<RobotGesture, 'keys'>): 'tall' | 'humanoid' | undefined {
  const uses = (ids: readonly GestureChannelId[]) => gesture.keys.some(key => ids.some(id => key[id]));
  return uses(LEG_CHANNELS.filter(id => id !== 'knees')) ? 'humanoid' : uses([...ARM_CHANNELS, 'knees']) ? 'tall' : undefined;
}

/** A part of R-01 grabbed in the view by « Poser » (docs/36 § 12.7). */
export type PosePart = 'head' | 'hull' | 'left' | 'right' | 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';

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
  // A hand (docs/202): up raises the arm, outwards opens it; Maj: up bends the elbow, right turns the hand.
  leftHand: [[['leftRaise', 0.6, 'up'], ['leftOpen', -0.4, 'right']], [['leftElbow', 0.5, 'up'], ['leftWrist', 0.8, 'right']]],
  rightHand: [[['rightRaise', 0.6, 'up'], ['rightOpen', 0.4, 'right']], [['rightElbow', 0.5, 'up'], ['rightWrist', -0.8, 'right']]],
  // A foot, standing: up lifts it; Maj: up brings it forward.
  leftFoot: [[['leftFoot', 0.06, 'up']], [['leftStep', 0.06, 'up']]],
  rightFoot: [[['rightFoot', 0.06, 'up']], [['rightStep', 0.06, 'up']]],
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
