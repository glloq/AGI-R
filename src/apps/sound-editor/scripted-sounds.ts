import { animationCues, type AnimationCue } from '../../content/animation/cues';
import type { LogicOpen } from '../../content/level-logic';
import type { Room } from '../../content/room';

/**
 * Sounds written in a sequence rather than on an object (SONS-CACHES, greg 2026-12-21: « aucune
 * logique cachée »): a sound key of an animation clip (Animer), a sound step of a reaction
 * (Orchestrer) or of a terminal, a sound on a key of a gesture of R-01. They play where the robot
 * is, without a place of the plan, so the atelier Sons lists them under their own node. Pure.
 */
export interface ScriptedSound {
  /** Where the sound is written in the room, key by key (stable while the room does not change). */
  readonly path: readonly (string | number)[];
  /** The atelier that writes it. */
  readonly atelier: 'Animer' | 'Orchestrer' | 'Terminal' | 'Geste de R-01';
  /** The clip, reaction, terminal or gesture, in the author's words. */
  readonly owner: string;
  readonly cue: AnimationCue;
  /** The key that holds the cue: `cue` for a step, `sound` for a key of a gesture. */
  readonly field: 'cue' | 'sound';
}

const isCue = (value: unknown): value is AnimationCue => typeof value === 'string' && (animationCues as readonly string[]).includes(value);
type Named = { readonly id?: unknown; readonly label?: unknown };
const nameOf = (item: Named | undefined, fallback: string) =>
  typeof item?.label === 'string' && item.label ? item.label : typeof item?.id === 'string' ? item.id : fallback;

/** Every sound step or key below `value`, with its path. */
function walk(value: unknown, path: (string | number)[], found: (path: (string | number)[], field: 'cue' | 'sound', cue: AnimationCue) => void) {
  if (Array.isArray(value)) { value.forEach((item, index) => walk(item, [...path, index], found)); return; }
  if (!value || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  if (record.do === 'sound' && isCue(record.cue)) found(path, 'cue', record.cue);
  else if (isCue(record.sound) && typeof record.t === 'number') found(path, 'sound', record.sound);
  for (const [key, item] of Object.entries(record)) if (item && typeof item === 'object') walk(item, [...path, key], found);
}

/** The sounds of the room's sequences, atelier by atelier, in the order they are written. */
export function scriptedSounds(room: Pick<Room, 'animations' | 'reactions' | 'terminals'>): ScriptedSound[] {
  const list: ScriptedSound[] = [];
  const add = (atelier: ScriptedSound['atelier'], owner: string) => (path: (string | number)[], field: 'cue' | 'sound', cue: AnimationCue) =>
    list.push({ path, atelier, owner, cue, field });
  room.animations?.clips?.forEach((clip, index) => walk(clip, ['animations', 'clips', index], add('Animer', nameOf(clip, `Clip ${index + 1}`))));
  room.animations?.gestures?.forEach((gesture, index) => walk(gesture, ['animations', 'gestures', index], add('Geste de R-01', nameOf(gesture as Named, `Geste ${index + 1}`))));
  room.reactions?.forEach((reaction, index) => walk(reaction, ['reactions', index], add('Orchestrer', nameOf(reaction, `Réaction ${index + 1}`))));
  if (room.terminals) walk(room.terminals, ['terminals'], add('Terminal', 'Terminal'));
  return list;
}

/** LIENS-10 (docs/140): where the sequence that plays the sound is written, when a line opens it. */
export function scriptedOpen(room: Pick<Room, 'animations' | 'reactions'>, sound: Pick<ScriptedSound, 'path'>): LogicOpen | undefined {
  const [root, second, third] = sound.path;
  if (root === 'reactions') {
    const reaction = room.reactions?.[second as number];
    return reaction && { at: 'reaction', id: reaction.id };
  }
  const clip = root === 'animations' && second === 'clips' ? room.animations?.clips[third as number] : undefined;
  return clip && { at: 'animation', clip: clip.id };
}

/** `room` with the sound at `path` replaced by `cue` (the rest is the same object). */
export function withScriptedCue<R extends object>(room: R, sound: Pick<ScriptedSound, 'path' | 'field'>, cue: AnimationCue): R {
  const set = (value: unknown, depth: number): unknown => {
    if (depth === sound.path.length) return { ...(value as object), [sound.field]: cue };
    const key = sound.path[depth]!;
    if (Array.isArray(value)) return value.map((item, index) => index === key ? set(item, depth + 1) : item);
    const record = value as Record<string, unknown>;
    return { ...record, [key]: set(record[key as string], depth + 1) };
  };
  return set(room, 0) as R;
}
