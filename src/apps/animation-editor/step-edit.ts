import type { EaseShape } from '../../content/animation/easing';
import { setKey } from '../../content/animation/edit';
import { properties, type AnimationValue } from '../../content/animation/properties';
import type { AnimationClip, AnimationTrack } from '../../content/animation/schema';
import { trackValueAt } from '../../runtime/animation/compile';
import { setSound, stepsOf } from './steps';

/*
 * An animation of one object read and changed as steps (docs/248): a pose reached at `t`, held until
 * `until`. Nothing new is written in the level: a step is an instant where tracks have keys, its pause
 * a second key of the same pose, its name a marker of the timeline. Pure functions, no DOM.
 */
const SAME = 1e-3;
const round = (t: number) => Math.round(t * 1000) / 1000;
const at = (a: number, b: number) => Math.abs(a - b) <= SAME;
type KeysTrack = Extract<AnimationTrack, { type: 'keys' }>;
const isKeys = (track: AnimationTrack): track is KeysTrack => track.type === 'keys';
const equal = (a: AnimationValue, b: AnimationValue) => (Array.isArray(a) && Array.isArray(b) ? a.every((value, index) => Math.abs(value - Number(b[index])) < 1e-4) : typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-4 : a === b);
const tidied = (value: AnimationValue): AnimationValue => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : Array.isArray(value) ? value.map(item => Math.round(item * 1e4) / 1e4) : value);
/** Reached softly unless the author says otherwise; what changes at once (visible, colour of a signal) has no way to be reached. */
const softly = (track: KeysTrack) => (properties[track.property].easings === 'all' ? 'smoothstep' as const : undefined);

export const STEP_LIMITS = { steps: 32, travel: 0.1, pause: 0, seconds: 60 } as const;
export interface Step { readonly t: number; readonly until: number; /** Given by the author; none: its number says it. */ readonly name?: string }

/** The one object an animation moves; undefined: none yet, or several. */
export function stepTarget(clip: AnimationClip): string | undefined {
  const targets = new Set(clip.tracks.flatMap(track => (track.type === 'keys' || track.type === 'behaviour' ? track.targets : [])));
  return targets.size === 1 ? [...targets][0] : undefined;
}
/** Why an animation is not shown as steps (it opens on the timeline); undefined: it is. */
export function stepsRefusal(clip: AnimationClip): string | undefined {
  const { tracks } = clip;
  if (tracks.some(track => track.type === 'camera')) return 'elle filme avec une caméra';
  if (tracks.some(track => track.type === 'robot')) return 'elle conduit R-01';
  if (tracks.some(track => track.type === 'sub')) return 'elle contient une autre animation';
  if (tracks.length && stepTarget(clip) === undefined) return tracks.some(track => track.type === 'keys' || track.type === 'behaviour') ? 'elle anime plusieurs objets' : 'elle ne bouge aucun objet';
  if (tracks.some(track => track.locked)) return 'une de ses pistes est verrouillée';
  if (stepsOf(clip).length > STEP_LIMITS.steps * 2) return 'elle a trop de clés';
  return undefined;
}

const nameAt = (clip: AnimationClip, t: number) => clip.markers?.find(marker => at(marker.t, t))?.label;
const NUMBERED = /^Étape \d+$/;
export function readSteps(clip: AnimationClip): Step[] {
  const tracks = clip.tracks.filter(isKeys), steps: { t: number; until: number; name?: string }[] = [];
  for (const t of stepsOf(clip)) {
    const last = steps.at(-1), name = nameAt(clip, t);
    // The same pose again, not a step of its own: the end of a pause.
    if (last && name === undefined && tracks.every(track => equal(trackValueAt(track, last.t), trackValueAt(track, t)))) last.until = t;
    else steps.push({ t, until: t, ...(name !== undefined && !NUMBERED.test(name) ? { name } : {}) });
  }
  // What is left after the last step is its pause; a first step alone waits for the next one.
  if (steps.length > 1) steps.at(-1)!.until = Math.max(steps.at(-1)!.until, clip.duration);
  return steps;
}
export const stepName = (step: Step | undefined, index: number) => step?.name ?? `Étape ${index + 1}`;

/** Every track gets a key where it already is at that instant, when it was on its way through it. */
const pin = (clip: AnimationClip, t: number): AnimationClip => ({ ...clip, tracks: clip.tracks.map(track => {
  if (!isKeys(track) || track.keys.some(key => at(key.t, t))) return track;
  const after = track.keys.find(key => key.t > t), before = [...track.keys].reverse().find(key => key.t < t);
  return after && before && !equal(after.v as AnimationValue, before.v as AnimationValue) ? setKey(track, t, tidied(trackValueAt(track, t)), after.ease) : track;
}) });

/** What lies between `from` and `to` takes `span` seconds instead; what follows moves with it. */
function retime(clip: AnimationClip, from: number, to: number, span: number): AnimationClip {
  const wide = to - from, delta = span - wide;
  const place = (t: number) => round(t <= from + SAME ? t : t >= to - SAME ? t + delta : from + (t - from) * span / wide);
  const items = <T extends { readonly t: number }>(list: readonly T[]) => list.map(item => ({ ...item, t: place(item.t) }));
  const tracks = clip.tracks.map((track): AnimationTrack => {
    if (track.type === 'keys' || track.type === 'signal') return { ...track, keys: items(track.keys) } as AnimationTrack;
    if (track.type === 'events') return { ...track, events: items(track.events) };
    if (track.type === 'behaviour') return { ...track, start: place(track.start), ...(track.end === undefined ? {} : { end: place(track.end) }) };
    return track;
  });
  const duration = Math.max(0.05, clip.duration >= to - SAME ? round(clip.duration + delta) : place(clip.duration));
  return { ...clip, duration, phase: Math.min(clip.phase, duration), tracks, ...(clip.markers ? { markers: items(clip.markers) } : {}) };
}

/** Seconds taken to come to a step from the one before. */
export const travelOf = (steps: readonly Step[], index: number) => (index > 0 ? round(steps[index]!.t - steps[index - 1]!.until) : 0);
export function setTravel(clip: AnimationClip, index: number, seconds: number): AnimationClip {
  const steps = readSteps(clip), from = steps[index - 1]?.until, to = steps[index]?.t;
  if (from === undefined || to === undefined) return clip;
  return retime(pin(pin(clip, from), to), from, to, Math.min(STEP_LIMITS.seconds, Math.max(STEP_LIMITS.travel, seconds)));
}

export const pauseOf = (step: Step) => round(step.until - step.t);
export function setPause(clip: AnimationClip, index: number, seconds: number): AnimationClip {
  const steps = readSteps(clip), step = steps[index];
  if (!step) return clip;
  const pause = round(Math.min(STEP_LIMITS.seconds, Math.max(0, seconds))), { t, until } = step, last = index === steps.length - 1;
  const bare = { ...pin(clip, t) };
  bare.tracks = bare.tracks.map(track => {
    if (!isKeys(track)) return track;
    const keys = track.keys.filter(key => key.t <= t + SAME || key.t > until + SAME);
    return { ...track, keys: keys.length ? keys : [{ ...track.keys[0]!, t }] };
  });
  const moved = retime(bare, t, until, pause);
  if (steps.length === 1) moved.duration = Math.max(clip.duration, t + pause);
  if (!pause || (last && steps.length > 1)) return moved;
  return { ...moved, tracks: moved.tracks.map(track => (isKeys(track) && (last || track.keys.some(key => key.t > t + pause)) ? setKey(track, t + pause, tidied(trackValueAt(track, t))) : track)) };
}

/** One more step after this one, a second later and in the same pose; what follows waits for it. */
export function insertStep(clip: AnimationClip, index: number): { readonly clip: AnimationClip; readonly index: number } | undefined {
  const steps = readSteps(clip), step = steps[index];
  if (!step || steps.length >= STEP_LIMITS.steps || (clip.markers?.length ?? 0) >= 32) return undefined;
  const { t, until } = step, last = index === steps.length - 1, next = round(until + 1);
  let made = pin(pin(clip, t), until);
  if (last) made = { ...made, duration: steps.length === 1 ? Math.max(next, clip.duration) : next };
  else made = retime(made, until, until, 1);
  const tracks = made.tracks.map(track => {
    if (!isKeys(track)) return track;
    const value = tidied(trackValueAt(track, t)), held = until > t + SAME ? setKey(track, until, value) : track;
    return setKey(held, next, value, softly(track));
  });
  // Its name keeps it apart from a pause of the step before, as long as nothing has moved.
  return { clip: { ...made, tracks, markers: [...made.markers ?? [], { t: next, label: `Étape ${index + 2}` }].sort((a, b) => a.t - b.t) }, index: index + 1 };
}

/** The clip after a change of its keys, each other step in the pose it had. */
function keepOthers(before: AnimationClip, after: AnimationClip, instants: readonly number[], rest: (track: KeysTrack) => AnimationValue): AnimationClip {
  return { ...after, tracks: after.tracks.map(track => {
    if (!isKeys(track)) return track;
    const old = before.tracks.find(item => item.id === track.id);
    let next = track;
    for (const t of instants) {
      const value = old && isKeys(old) ? trackValueAt(old, t) : rest(track);
      if (!equal(trackValueAt(next, t), value)) next = setKey(next, t, tidied(value), softly(track));
    }
    return next;
  }) };
}
const instantsBut = (steps: readonly Step[], index: number) => steps.flatMap((step, other) => (other === index ? [] : step.until > step.t + SAME ? [step.t, step.until] : [step.t]));

export function withoutStep(clip: AnimationClip, index: number): AnimationClip {
  const steps = readSteps(clip), step = steps[index];
  if (!step || steps.length < 2) return clip;
  const { t, until } = step, others = instantsBut(steps, index), silent = setSound(clip, t, undefined);
  const bare: AnimationClip = { ...silent, tracks: silent.tracks.map(track => {
    if (!isKeys(track)) return track;
    const keys = track.keys.filter(key => key.t < t - SAME || key.t > until + SAME);
    return { ...track, keys: keys.length ? keys : [{ ...track.keys[0]!, t: others[0]!, v: tidied(trackValueAt(track, others[0]!)) as KeysTrack['keys'][number]['v'] }] };
  }) };
  const markers = clip.markers?.filter(marker => !at(marker.t, t));
  if (markers?.length) bare.markers = markers; else delete bare.markers;
  const kept = keepOthers(clip, bare, others, () => 0);
  // The way there and the pause leave with it: the next step keeps its own.
  const from = index ? steps[index - 1]!.until : t, to = index ? until : steps[1]!.t;
  const closed = retime(kept, from, to, 0);
  return steps.length === 2 ? { ...closed, duration: Math.max(1, closed.duration) } : closed;
}

export type Pace = 'soft' | 'even' | 'sharp' | 'other';
const PACES: Record<Exclude<Pace, 'other'>, EaseShape> = { soft: 'smoothstep', even: 'linear', sharp: 'ease-out' };
const arrivals = (clip: AnimationClip, t: number) => clip.tracks.flatMap(track => (isKeys(track) && softly(track) ? track.keys.flatMap((key, index) => (index > 0 && at(key.t, t) ? [{ ease: key.ease ?? 'linear', moves: !equal(key.v as AnimationValue, track.keys[index - 1]!.v as AnimationValue) }] : [])) : []));
/** How a step is reached: what most of what moves then does; undefined: nothing there has a pace. */
export function paceOf(clip: AnimationClip, step: Step): Pace | undefined {
  const all = arrivals(clip, step.t), { ease } = all.find(item => item.moves) ?? all[0] ?? {};
  if (ease === undefined) return undefined;
  if (typeof ease === 'object') return 'other';
  return ['smoothstep', 'ease-in-out', 'sine'].includes(ease) ? 'soft' : ease === 'linear' ? 'even' : ease === 'ease-out' ? 'sharp' : 'other';
}
export const setPace = (clip: AnimationClip, step: Step, pace: Exclude<Pace, 'other'>): AnimationClip => ({ ...clip, tracks: clip.tracks.map(track => (isKeys(track) && softly(track)
  ? { ...track, keys: track.keys.map(key => (at(key.t, step.t) ? { ...key, ease: PACES[pace] } : key)) } as KeysTrack : track)) });

export function renameStep(clip: AnimationClip, step: Step, name: string): AnimationClip {
  const others = (clip.markers ?? []).filter(marker => !at(marker.t, step.t));
  return { ...clip, markers: [...others, { t: step.t, label: name.slice(0, 40) }].sort((a, b) => a.t - b.t) };
}

/**
 * Writes a pose in one step alone, pause included; the other steps stay as they were.
 * `write`: the clip with that pose keyed at an instant; `rest`: where a part stands when nothing moves it.
 */
export function poseStep(clip: AnimationClip, index: number, write: (clip: AnimationClip, t: number) => AnimationClip | undefined, rest: (track: KeysTrack) => AnimationValue): AnimationClip | undefined {
  const steps = readSteps(clip), step = steps[index];
  if (!step) return write(clip, 0);
  let next = write(clip, step.t);
  if (next && step.until > step.t + SAME) next = write(next, step.until);
  if (!next) return undefined;
  const made = next.tracks.map(track => {
    const old = clip.tracks.find(item => item.id === track.id);
    if (!isKeys(track) || (old && isKeys(old) && old.keys.some(key => at(key.t, step.t)))) return track;
    const ease = softly(track);
    return ease ? { ...track, keys: track.keys.map(key => (at(key.t, step.t) && key.t > 0 ? { ...key, ease } : key)) } as KeysTrack : track;
  });
  return keepOthers(clip, { ...next, tracks: made }, instantsBut(steps, index), rest);
}

const seconds = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} s`;
/** « 4 étapes, 3,5 s, une fois ». */
export function stepsSummary(clip: AnimationClip): string {
  const steps = readSteps(clip).length, refusal = stepsRefusal(clip);
  const how = { none: 'une fois', loop: 'en boucle', 'ping-pong': 'en aller-retour' }[clip.loop];
  const what = refusal ? 'timeline' : steps ? `${steps} étape${steps > 1 ? 's' : ''}` : clip.tracks.length ? 'mouvement tout prêt' : 'vide';
  return `${what}, ${seconds(clip.duration)}, ${how}`;
}
