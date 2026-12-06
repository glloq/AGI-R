import type * as z from 'zod/mini';
import { roomSchema, type Room } from './room';
import { gameTerminals } from './terminals';

/**
 * « Exporter pour le jeu » (ADR 0092): the smallest file that plays the same level. Three passes,
 * each one checked: the result, read back by the room schema, must give exactly the room it came
 * from (once the edit-only data is out); otherwise that pass is dropped and the file only loses less.
 *
 * 1. Edit-only data: terminal test scenarios and the place and note of dialogue nodes (docs/47 § 19),
 *    the author's note of the objectives, the library folder of animation clips.
 * 2. What nothing uses: a memory, a saved motion, a camera or a clip (not started with the level)
 *    whose id no other part of the level names. Ids are stable names, read only by name.
 * 3. Values equal to the schema's default: the schema puts them back when the file is read.
 * 4. Float noise of computed values (`0.9000000000000004` → `0.9`): 12 significant digits, a
 *    change below 1e-9 of the value, checked as such.
 *
 * Imported textures and models are already limited to those the room uses (`levelFile`).
 */
export function gameLevel(input: Room) {
  const before = JSON.stringify(input).length;
  const edited = withoutEditData(roomSchema.parse(gameTerminals(input)));
  const { room: used, removed } = withoutUnused(edited);
  const reference = roomSchema.parse(used);
  // Checked, never assumed: a pass that changes the level read back is not applied.
  const compact = withoutDefaults(roomDocumentOf(roomSchema), used) as Room;
  const defaults = sameJson(roomSchema.parse(compact), reference) ? compact : used;
  const rounded = withoutNoise(defaults) as Room;
  const room = close(roomSchema.parse(rounded), reference) ? rounded : defaults;
  return { room, removed, bytes: { before, after: JSON.stringify(room).length } };
}

/** « 12,1 ko au lieu de 15,9 ko, 1 mémoire et 2 clips inutilisés retirés » (the room text, before its resources). */
export function describeGameLevel(level: ReturnType<typeof gameLevel>) {
  const kb = (bytes: number) => `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ko`;
  const names = { memories: 'mémoire(s)', motions: 'mouvement(s)', clips: 'clip(s)', cameras: 'caméra(s)' } as const;
  const parts = (Object.keys(names) as (keyof typeof names)[]).filter(key => level.removed[key] > 0).map(key => `${level.removed[key]} ${names[key]}`);
  return `${kb(level.bytes.after)} au lieu de ${kb(level.bytes.before)}${parts.length ? ` ; inutilisés, retirés : ${parts.join(', ')}` : ''}`;
}

function withoutEditData(room: Room): Room {
  const copy = structuredClone(room);
  if (copy.objectives) delete copy.objectives.note;
  for (const clip of copy.animations?.clips ?? []) delete clip.folder;
  return copy;
}

/** Every string of a value (ids are read by name: a name nowhere else is used nowhere). */
function strings(value: unknown, into: Set<string>) {
  if (typeof value === 'string') into.add(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, into);
  else if (value && typeof value === 'object') for (const item of Object.values(value)) strings(item, into);
  return into;
}

function withoutUnused(room: Room) {
  type Named = { id: string };
  const lists = {
    memories: room.memories ?? [],
    motions: room.motions ?? [],
    clips: room.animations?.clips ?? [],
    cameras: room.animations?.cameras ?? [],
  };
  // Roots: the level without these lists, plus the clips that start with the level.
  const roots = { ...room, memories: undefined, motions: undefined, animations: undefined };
  const kept = new Set<Named>(lists.clips.filter(clip => clip.autoplay));
  const candidates: Named[] = [...lists.memories, ...lists.motions, ...lists.clips, ...lists.cameras];
  for (;;) {
    const named = strings([...kept].map(item => ({ ...item, id: undefined })), strings(roots, new Set()));
    const next = candidates.filter(item => !kept.has(item) && named.has(item.id));
    if (!next.length) break;
    for (const item of next) kept.add(item);
  }
  const keep = <T extends Named>(items: readonly T[]) => items.filter(item => kept.has(item));
  const removed = {
    memories: lists.memories.length - keep(lists.memories).length,
    motions: lists.motions.length - keep(lists.motions).length,
    clips: lists.clips.length - keep(lists.clips).length,
    cameras: lists.cameras.length - keep(lists.cameras).length,
  };
  const copy: Room = { ...room };
  if (room.memories) copy.memories = keep(room.memories);
  if (room.motions) copy.motions = keep(room.motions);
  if (room.animations) copy.animations = { ...room.animations, clips: keep(room.animations.clips), cameras: keep(room.animations.cameras) };
  return { room: copy, removed };
}

// ---- Defaults -------------------------------------------------------------------------------------

type Def = { type: string; [key: string]: unknown };
const defOf = (schema: unknown) => (schema as { _zod: { def: Def } })._zod.def;
const OMIT = Symbol('omit');

/** The document schema behind the migration step of `roomSchema`. */
function roomDocumentOf(schema: z.ZodMiniType): z.ZodMiniType {
  const def = defOf(schema);
  return (def.type === 'pipe' && defOf(def.in).type === 'transform' ? def.out : schema) as z.ZodMiniType;
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Numbers to 12 significant digits: the float noise of computed positions goes. */
function withoutNoise(value: unknown): unknown {
  if (typeof value === 'number') return Number.isInteger(value) ? value : Number(value.toPrecision(12));
  if (Array.isArray(value)) return value.map(withoutNoise);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutNoise(item)]));
  return value;
}

/** Same shape and same values, numbers within 1e-9 of each other (relative above 1). */
function close(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => close(item, b[index]));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = Object.keys(a).filter(key => (a as Record<string, unknown>)[key] !== undefined);
    const other = Object.keys(b).filter(key => (b as Record<string, unknown>)[key] !== undefined);
    return keys.length === other.length && keys.every(key => close((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
  }
  return a === b;
}

/**
 * The value without the fields whose value is the schema's default (and so filled again when read).
 * Unions follow the option the parser takes: the first that accepts the value.
 */
function withoutDefaults(schema: unknown, value: unknown): unknown {
  const def = defOf(schema);
  switch (def.type) {
    case 'default':
    case 'prefault':
      return sameJson(value, def.defaultValue) ? OMIT : withoutDefaults(def.innerType, value);
    case 'optional':
    case 'nullable':
    case 'readonly':
    case 'nonoptional':
    case 'catch':
      return value === undefined ? value : withoutDefaults(def.innerType, value);
    case 'pipe':
      return withoutDefaults(defOf(def.in).type === 'transform' ? def.out : def.in, value);
    case 'lazy':
      return withoutDefaults((def.getter as () => unknown)(), value);
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
      const shape = def.shape as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) {
        if (item === undefined) continue;
        const field = shape[key];
        const kept = field ? withoutDefaults(field, item) : item;
        if (kept !== OMIT) out[key] = kept;
      }
      return out;
    }
    case 'array':
      return Array.isArray(value) ? value.map(item => keepItem(withoutDefaults(def.element, item), item)) : value;
    case 'tuple':
      return Array.isArray(value) ? value.map((item, index) => keepItem(withoutDefaults((def.items as unknown[])[index], item), item)) : value;
    case 'record':
      if (!value || typeof value !== 'object') return value;
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, keepItem(withoutDefaults(def.valueType, item), item)]));
    case 'union': {
      const option = (def.options as unknown[]).find(candidate => accepts(candidate, value));
      return option ? withoutDefaults(option, value) : value;
    }
    default:
      return value;
  }
}

/** An item of a list or a tuple keeps its place even when it equals a default. */
const keepItem = (stripped: unknown, item: unknown) => (stripped === OMIT ? item : stripped);

/** Whether a schema accepts a value, as the union's parser asks each option in turn. */
function accepts(schema: unknown, value: unknown) {
  const result = (schema as z.ZodMiniType)['~standard'].validate(value);
  return !(result instanceof Promise) && !result.issues;
}
