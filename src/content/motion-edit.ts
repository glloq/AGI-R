import type { Easing } from './animation/easing';
import { properties, type AnimationTarget, type AnimationValue, type PropertyId } from './animation/properties';
import type { AnimationClip } from './animation/schema';
import { motionDuration, motionTracks } from './reaction-clips';
import { REACTION_LIMITS, type Motion, type MotionKey, type MotionTrack, type Step } from './reactions';

/**
 * Editing a mouvement of a reaction (docs/46 § 6.4, § 6.5, ADR 0079): the action « Animer » is
 * stored as written, keys of properties of one object. A mouvement with two keys on one property
 * is shown and set by fields (« Tourner de 80° en 2 s »); the same data with more keys is shown by
 * its keys. Nothing is converted: the fields read and write the keys. Pure functions only.
 */

export type AnimateStep = Extract<Step, { do: 'animate' }>;
type Pivot = readonly [number, number, number];

/** The five « allures » of a reaction (the nine interpolations stay in « Animer »). */
export const allures: readonly (readonly [Easing, string, string])[] = [
  ['linear', 'Régulière', '─'], ['ease-in-out', 'Douce', '⌒'], ['ease-in', 'Qui démarre', '╱'], ['ease-out', 'Qui freine', '╲'], ['bounce', 'Avec un rebond', '∿'],
];

/** The simple mouvements of the menu « + action », each one property with two keys. */
export const simpleKinds = ['move', 'turn', 'scale', 'appear', 'disappear', 'light', 'glow', 'color'] as const;
export type SimpleKind = (typeof simpleKinds)[number];
export const simpleKindLabels: Readonly<Record<SimpleKind, string>> = {
  move: 'Déplacer', turn: 'Tourner', scale: 'Agrandir ou rétrécir', appear: 'Faire apparaître', disappear: 'Faire disparaître',
  light: 'Allumer ou éteindre en fondu', glow: 'Faire luire en fondu', color: 'Changer la couleur',
};
export const simpleKindHints: Readonly<Record<SimpleKind, string>> = {
  move: 'de quelques mètres, en N secondes', turn: 'de N degrés, autour d’une charnière', scale: 'd’un facteur, en N secondes',
  appear: 'en fondu', disappear: 'en fondu', light: 'jusqu’à une intensité', glow: 'l’émission de sa matière', color: 'en fondu vers une couleur',
};

const isLight = (entity: AnimationTarget) => entity.mechanism?.type === 'light';
/** The property a simple mouvement writes on this object. */
export function kindProperty(kind: SimpleKind, entity: AnimationTarget): PropertyId {
  switch (kind) {
    case 'move': return 'motion.offset';
    case 'turn': return 'transform.rotation';
    case 'scale': return 'transform.scale';
    case 'appear': case 'disappear': return 'material.opacity';
    case 'light': return 'light.intensity';
    case 'glow': return 'material.emission';
    case 'color': return isLight(entity) ? 'light.color' : 'material.color';
  }
}
/** Why this object does not take this mouvement (the reason of the registry), if it does not. */
export function kindRefusal(kind: SimpleKind, entity: AnimationTarget, linked: boolean): string | undefined {
  return properties[kindProperty(kind, entity)].unavailable(entity, linked);
}

/** A new simple mouvement on an object, with values that show something at once. */
export function newMotion(kind: SimpleKind, entity: AnimationTarget): AnimateStep {
  const property = kindProperty(kind, entity);
  const pair = (from: AnimationValue, to: AnimationValue, seconds: number, ease: Easing = 'ease-in-out'): AnimateStep => ({
    do: 'animate', entity: entity.id,
    tracks: [{ property, keys: [{ t: 0, v: copy(from) as MotionKey['v'] }, { t: seconds, v: copy(to) as MotionKey['v'], ...(properties[property].easings === 'all' ? { ease } : {}) }] }],
  });
  switch (kind) {
    case 'move': return pair([0, 0, 0], [0, 1, 0], 1);
    case 'turn': return pair([0, 0, 0], [0, 90, 0], 1);
    case 'scale': return pair([1, 1, 1], [1.2, 1.2, 1.2], 0.5);
    case 'appear': return pair(0, 1, 1);
    case 'disappear': return pair(1, 0, 1);
    case 'light': return pair(0, 1, 1);
    case 'glow': return pair(0, 1.5, 1);
    case 'color': return pair('#ffffff', '#ff3b30', 1);
  }
}

export interface SimpleMotion {
  readonly kind: SimpleKind;
  readonly property: PropertyId;
  readonly from: AnimationValue;
  readonly to: AnimationValue;
  readonly seconds: number;
  readonly ease: Easing | undefined;
}
const sameVector = (value: AnimationValue, expected: readonly number[]) => Array.isArray(value) && value.length === expected.length && value.every((item, index) => Math.abs(item - expected[index]!) < 1e-9);

/** The mouvement as a simple action, when it is one: one property, two keys, the first at 0. */
export function simpleMotion(step: Pick<AnimateStep, 'tracks'>): SimpleMotion | undefined {
  if (step.tracks.length !== 1) return undefined;
  const track = step.tracks[0]!;
  if (track.keys.length !== 2 || track.keys[0]!.t !== 0) return undefined;
  const from = track.keys[0]!.v;
  const to = track.keys[1]!.v;
  const seconds = track.keys[1]!.t;
  const ease = track.keys[1]!.ease;
  const kind = ((): SimpleKind | undefined => {
    switch (track.property) {
      case 'motion.offset': return sameVector(from, [0, 0, 0]) ? 'move' : undefined;
      case 'transform.rotation': return sameVector(from, [0, 0, 0]) ? 'turn' : undefined;
      case 'transform.scale': return sameVector(from, [1, 1, 1]) ? 'scale' : undefined;
      case 'material.opacity': return typeof from === 'number' && typeof to === 'number' ? (to < from ? 'disappear' : 'appear') : undefined;
      case 'light.intensity': return 'light';
      case 'material.emission': return 'glow';
      case 'material.color': case 'light.color': return 'color';
      default: return undefined;
    }
  })();
  return kind && seconds > 0 ? { kind, property: track.property, from, to, seconds, ease } : undefined;
}

/** A simple mouvement with another arrival value, duration or allure (the keys are rewritten). */
export function setSimple(step: AnimateStep, change: { to?: AnimationValue; seconds?: number; ease?: Easing }): AnimateStep {
  const simple = simpleMotion(step);
  if (!simple) return step;
  const [first, last] = step.tracks[0]!.keys as [MotionKey, MotionKey];
  const seconds = change.seconds === undefined ? last.t : clampTime(change.seconds);
  const arrival: MotionKey = { t: seconds, v: copy(change.to ?? last.v) as MotionKey['v'] };
  const ease = change.ease ?? last.ease;
  if (ease) arrival.ease = ease;
  return { ...step, tracks: [{ ...step.tracks[0]!, keys: [first, arrival] }] };
}

const clampTime = (seconds: number) => Math.round(Math.max(0.05, Math.min(600, seconds)) * 1000) / 1000;
const copy = (value: AnimationValue): AnimationValue => (Array.isArray(value) ? [...value] : value);
const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** The times of the keys of a mouvement, in order, once each. */
export function keyTimes(step: Pick<AnimateStep, 'tracks'>): number[] {
  return [...new Set(step.tracks.flatMap(track => track.keys.map(key => key.t)))].sort((a, b) => a - b);
}

/** The allure the mouvement uses everywhere, or undefined when its segments differ. */
export function motionEase(step: Pick<AnimateStep, 'tracks'>): Easing | undefined {
  const eases = new Set(step.tracks.flatMap(track => track.keys.slice(1).map(key => key.ease ?? 'linear')));
  return eases.size === 1 ? [...eases][0] : undefined;
}

/** Every segment of the mouvement reached with this allure (steps of booleans stay steps). */
export function setEase(step: AnimateStep, ease: Easing): AnimateStep {
  return {
    ...step,
    tracks: step.tracks.map(track => (properties[track.property].easings === 'all'
      ? { ...track, keys: track.keys.map((key, index) => (index ? { ...key, ease } : key)) }
      : track)),
  };
}

/** The mouvement lasting `seconds`: every key keeps its share of the way. */
export function stretchMotion(step: AnimateStep, seconds: number): AnimateStep {
  const length = motionDuration(step.tracks);
  if (length <= 0) return step;
  const factor = clampTime(seconds) / length;
  return { ...step, tracks: step.tracks.map(track => ({ ...track, keys: track.keys.map(key => ({ ...key, t: round3(Math.min(600, key.t * factor)) })) })) };
}

const SAME_TIME = 0.025;

/**
 * The pose of the object at `t` written as keys (docs/46 § 6.5): for each property given, the
 * key at that time is replaced, or one is added. A property that had no keys gets one at 0 with
 * the value it had before (its neutral value: a mouvement is relative to where the object is), so
 * only what changes is animated. Undefined when a limit would be passed (keys or properties).
 */
export function poseKeys(step: AnimateStep, pose: ReadonlyMap<PropertyId, AnimationValue>, t: number, ease?: Easing): AnimateStep | undefined {
  const time = round3(Math.max(0, Math.min(600, t)));
  const tracks: MotionTrack[] = step.tracks.map(track => ({ ...track, keys: [...track.keys] }));
  for (const [property, value] of pose) {
    let track = tracks.find(item => item.property === property);
    if (!track) {
      if (tracks.length >= REACTION_LIMITS.motionTracks) return undefined;
      track = { property, keys: time > SAME_TIME ? [{ t: 0, v: copy(properties[property].neutral) as MotionKey['v'] }] : [] };
      tracks.push(track);
    }
    const at = track.keys.findIndex(key => Math.abs(key.t - time) < SAME_TIME);
    const smooth = properties[property].easings === 'all';
    const key: MotionKey = { t: at >= 0 ? track.keys[at]!.t : time, v: copy(value) as MotionKey['v'] };
    const kept = at >= 0 ? track.keys[at]!.ease : ease;
    if (smooth && kept && (at > 0 || (at < 0 && time > 0))) key.ease = kept;
    if (at >= 0) track.keys[at] = key;
    else {
      if (track.keys.length >= REACTION_LIMITS.keys) return undefined;
      track.keys.push(key);
      track.keys.sort((a, b) => a.t - b.t);
    }
  }
  return { ...step, tracks };
}

/** The mouvement without its keys at `t` (a track left without keys goes); undefined if nothing is left. */
export function removeKeysAt(step: AnimateStep, t: number): AnimateStep | undefined {
  const tracks = step.tracks
    .map(track => ({ ...track, keys: track.keys.filter(key => Math.abs(key.t - t) >= SAME_TIME) }))
    .filter(track => track.keys.length > 0);
  return tracks.length ? { ...step, tracks } : undefined;
}

/** The keys at `t` moved to `to` (s); refused (undefined) when another key is already there. */
export function moveKeysAt(step: AnimateStep, t: number, to: number): AnimateStep | undefined {
  const time = round3(Math.max(0, Math.min(600, to)));
  if (step.tracks.some(track => track.keys.some(key => Math.abs(key.t - time) < SAME_TIME && Math.abs(key.t - t) >= SAME_TIME))) return undefined;
  return {
    ...step,
    tracks: step.tracks.map(track => ({ ...track, keys: track.keys.map(key => (Math.abs(key.t - t) < SAME_TIME ? { ...key, t: time } : key)).sort((a, b) => a.t - b.t) })),
  };
}

/** The hinge points offered by name (docs/46 § 6.4): from the centre of the object, in metres. */
export const hinges = ['center', 'left', 'right', 'top', 'bottom'] as const;
export type Hinge = (typeof hinges)[number];
export const hingeLabels: Readonly<Record<Hinge, string>> = { center: 'centre', left: 'bord gauche', right: 'bord droit', top: 'haut', bottom: 'bas' };
export function hingePoint(hinge: Hinge, size: readonly number[]): Pivot | undefined {
  const half = (axis: number) => round3((size[axis] ?? 0) / 2);
  switch (hinge) {
    case 'center': return undefined;
    case 'left': return [-half(0), 0, 0];
    case 'right': return [half(0), 0, 0];
    case 'top': return [0, half(1), 0];
    case 'bottom': return [0, -half(1), 0];
  }
}
/** The hinge a pivot is, or undefined for a point set elsewhere (« Animer »). */
export function hingeOf(pivot: Pivot | undefined, size: readonly number[]): Hinge | undefined {
  if (!pivot) return 'center';
  return hinges.find(hinge => { const point = hingePoint(hinge, size); return point && point.every((value, axis) => Math.abs(value - pivot[axis]!) < 1e-6); });
}

/** Whether the object is moved for real (it carries R-01) or only drawn moved (docs/39 § 10.5). */
export function motionNotes(step: Pick<AnimateStep, 'tracks'>, entity: AnimationTarget & { readonly solid: boolean }): string[] {
  const notes: string[] = [];
  const touched = new Set(step.tracks.map(track => track.property));
  if (entity.solid && touched.has('motion.offset')) notes.push('solide : le déplacement est simulé, il porte R-01 et s’arrête devant lui');
  if (entity.solid && (touched.has('transform.rotation') || touched.has('transform.scale'))) notes.push('solide : la collision ne tourne pas et ne change pas de taille');
  return notes;
}

// ---- Bridges with « Animer » (docs/46 § 6.9) ----------------------------------------------------

/** The mouvement as an animation of « Animer », the same keys on the same object (exact copy). */
export function motionToClip(motion: Pick<AnimateStep, 'entity' | 'tracks' | 'pivot' | 'path'>, id: string, label: string): AnimationClip {
  return {
    id, label, duration: Math.max(0.05, motionDuration(motion.tracks)), delay: 0, speed: 1, loop: 'none', end: 'hold',
    autoplay: false, phase: 0, priority: 0, tracks: motionTracks(motion.entity, motion),
  };
}

/**
 * An animation that is only keys on one object, as a mouvement of a reaction (« Simplifier en
 * action »); undefined, with the reason, for anything the action cannot hold without loss.
 */
export function clipToMotion(clip: AnimationClip): { motion: Pick<AnimateStep, 'entity' | 'tracks' | 'pivot' | 'path'> } | { refusal: string } {
  if (clip.loop !== 'none' || clip.speed !== 1 || clip.delay !== 0 || clip.phase !== 0) return { refusal: 'elle boucle, attend ou change de vitesse' };
  if (clip.cinematic || clip.priority !== 0) return { refusal: 'c’est une cinématique ou elle a une priorité' };
  if (!clip.tracks.length || clip.tracks.length > REACTION_LIMITS.motionTracks) return { refusal: `une action a de 1 à ${REACTION_LIMITS.motionTracks} propriétés` };
  const tracks: MotionTrack[] = [];
  let entity: string | undefined;
  let pivot: Pivot | undefined;
  let path: 'smooth' | undefined;
  for (const track of clip.tracks) {
    if (track.type !== 'keys') return { refusal: 'elle a d’autres pistes que des clés (comportements, sons, caméra…)' };
    if (!track.enabled || track.targets.length !== 1 || track.blend || track.turn || track.part || track.stagger) return { refusal: 'une piste vise plusieurs objets ou utilise un réglage expert' };
    if (entity !== undefined && track.targets[0] !== entity) return { refusal: 'elle anime plusieurs objets' };
    entity = track.targets[0]!;
    if (tracks.some(item => item.property === track.property)) return { refusal: 'une propriété y a deux pistes' };
    if (track.keys.length > REACTION_LIMITS.keys) return { refusal: `une piste a plus de ${REACTION_LIMITS.keys} clés` };
    if (track.pivot) {
      if (pivot && !pivot.every((value, axis) => value === track.pivot![axis])) return { refusal: 'ses pistes tournent autour de points différents' };
      pivot = track.pivot;
    }
    if (track.path === 'smooth') path = 'smooth';
    tracks.push({ property: track.property, keys: track.keys.map(key => ({ t: key.t, v: copy(key.v) as MotionKey['v'], ...(key.ease ? { ease: key.ease } : {}) })) });
  }
  return { motion: { entity: entity!, tracks, ...(pivot ? { pivot: [...pivot] as [number, number, number] } : {}), ...(path ? { path } : {}) } };
}

/** A saved mouvement made from an action (relative, without its object). */
export function saveMotion(step: AnimateStep, id: string, label: string): Motion {
  return { id, label, tracks: step.tracks.map(track => ({ property: track.property, keys: track.keys.map(key => ({ ...key, v: copy(key.v) as MotionKey['v'] })) })), ...(step.pivot ? { pivot: [...step.pivot] as [number, number, number] } : {}), ...(step.path ? { path: step.path } : {}) };
}

/** The properties of a saved mouvement this object refuses, with the reason (empty: it takes it). */
export function motionRefusals(motion: Pick<Motion, 'tracks'>, entity: AnimationTarget, linked: boolean): string[] {
  return motion.tracks.flatMap(track => { const reason = properties[track.property].unavailable(entity, linked); return reason ? [`${properties[track.property].label} : ${reason}`] : []; });
}
