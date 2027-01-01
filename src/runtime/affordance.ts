import type { Entity, Mechanism } from '../content/room';
import type { ConsoleState } from './consoles';

type Axis = 'x' | 'y' | 'z';
type Decal = Extract<Mechanism, { type: 'decal' }>;
/** A mini-game's settings (lots E-7, MJ-1, MJ-2): game, size or level, draw, window. */
export type MiniGameSettings = NonNullable<Extract<Mechanism, { type: 'terminal' }>['grid']>;
/** LOGIQUE-1 (docs/164): the settings of a components table. */
export type CircuitSettings = NonNullable<Extract<Mechanism, { type: 'terminal' }>['circuit']>;
/** TABLES-1: the settings of a puzzle table (its kind, level and draw). */
export type TableSettings = NonNullable<Extract<Mechanism, { type: 'terminal' }>['table']>;

/** Reading range of an entity that is only read (a poster, a plaque): sight, not the gripper's reach. */
export const INSPECT_RANGE = 2.5;

/** A floppy as a console panel lists it. */
export interface DiskInfo {
  readonly id: string;
  readonly label: string;
  readonly kind: string;
}

/**
 * What the player can do with an entity, described by the world for the focus panels (never
 * DOM, never a way to change the world: panels send typed actions back through the tick).
 * - `direct`: one action, E does it (no panel unless the entity can also be read);
 * - `dial`: a crank, `stops` evenly spaced steps around `axis`, `index` the current one;
 * - `detents`: a lever, its declared angles (radians, increasing), `index` the current one;
 * - `answer`: a terminal question;
 * - `console`: an AGI-R console, its power, slot and the floppies the robot carries;
 * - `read`: nothing to do but read (see {@link reading}).
 */
export type Affordance =
  | { readonly kind: 'direct' }
  | { readonly kind: 'dial'; readonly axis: Axis; readonly stops: number; readonly index: number }
  | { readonly kind: 'detents'; readonly axis: Axis; readonly angles: readonly number[]; readonly index: number }
  | { readonly kind: 'answer'; readonly prompt: string; readonly hint?: string; readonly solved: boolean;
    /** Lot E-7a: a mini-game seen from above instead of the question; solving it gives the answer. */
    readonly grid?: MiniGameSettings & { readonly answer: string };
    /** LOGIQUE-1: a components table instead of the question; its circuit found gives the answer. */
    readonly circuit?: CircuitSettings & { readonly answer: string };
    /** TABLES-1: a puzzle table instead of the question; its board right gives the answer. */
    readonly table?: TableSettings & { readonly answer: string } }
  /** v18: a rotary selector, its named positions and the current one (index from 0). */
  | { readonly kind: 'choices'; readonly labels: readonly string[]; readonly index: number }
  /** v18: a keypad, its number of digits and the number it sends now. */
  | { readonly kind: 'keypad'; readonly digits: number; readonly value: number }
  | {
    readonly kind: 'console'; readonly power: boolean; readonly disk?: DiskInfo & { readonly text?: string; readonly accepted: boolean };
    readonly carried: readonly DiskInfo[]; readonly handsFull: boolean;
  }
  | { readonly kind: 'read' };

/** What a reading view shows: a title, sharp text, a procedural picture or the painted marking itself. */
export interface Reading {
  readonly title: string;
  readonly text?: string;
  readonly artwork?: string;
  /** A painted marking: the panel paints it again at full resolution, never a capture of the frame. */
  readonly decal?: Decal;
}

/** Whether an entity has something to read: its `inspect` field, or a marking declared as a clue. */
export function inspectable(entity: Entity) {
  return entity.inspect !== undefined || (entity.mechanism?.type === 'decal' && entity.mechanism.clue);
}

export function reading(entity: Entity): Reading | undefined {
  if (!inspectable(entity)) return undefined;
  const decal = entity.mechanism?.type === 'decal' ? entity.mechanism : undefined;
  return {
    title: entity.inspect?.title ?? entity.label,
    text: entity.inspect?.text,
    artwork: entity.inspect?.artwork,
    decal,
  };
}

/** Index of a crank step for its output angle (any number of turns). */
/** Step index of a crank from its former angle output (snapshots before v16). */
export function crankIndex(angle: number, stops: number) {
  return ((Math.round(angle * stops / (2 * Math.PI)) % stops) + stops) % stops;
}

/** Index of the lever detent closest to its former angle output (snapshots before v16). */
export function detentIndex(angle: number, detents: readonly number[]) {
  let best = 0;
  detents.forEach((value, index) => { if (Math.abs(value - angle) < Math.abs(detents[best]! - angle)) best = index; });
  return best;
}

export function diskInfo(entity: Entity | undefined): DiskInfo | undefined {
  const mechanism = entity?.mechanism;
  return entity && mechanism?.type === 'item' && mechanism.disk ? { id: entity.id, label: mechanism.disk.label, kind: mechanism.disk.kind } : undefined;
}

/** The affordance of one mechanism from the state the world exposes. */
export function describe(entity: Entity, state: {
  readonly output: unknown;
  readonly solved: boolean;
  readonly console?: Readonly<ConsoleState>;
  readonly accepted?: boolean;
  readonly carried: readonly Entity[];
  readonly handsFull: boolean;
  readonly entity: (id: string) => Entity | undefined;
}): Affordance {
  const mechanism = entity.mechanism;
  // v16: a lever or crank sends its step (1 to N); the panel shows the index (0 to N − 1).
  const step = typeof state.output === 'number' ? Math.round(state.output) - 1 : 0;
  switch (mechanism?.type) {
    case 'crank':
      return { kind: 'dial', axis: mechanism.axis, stops: mechanism.stops, index: Math.min(mechanism.stops - 1, Math.max(0, step)) };
    case 'lever':
      return { kind: 'detents', axis: mechanism.axis, angles: mechanism.detents, index: Math.min(mechanism.detents.length - 1, Math.max(0, step)) };
    case 'selector':
      // Its names are on it: E turns it at once, no panel.
      if (mechanism.face) return { kind: 'direct' };
      return { kind: 'choices', labels: mechanism.labels, index: Math.min(mechanism.labels.length - 1, Math.max(0, step)) };
    case 'keypad':
      return { kind: 'keypad', digits: mechanism.digits, value: typeof state.output === 'number' ? state.output : 0 };
    case 'terminal':
      return { kind: 'answer', prompt: mechanism.prompt, hint: mechanism.hint, solved: state.solved, ...(mechanism.grid ? { grid: { ...mechanism.grid, answer: mechanism.answers[0]! } } : {}), ...(mechanism.circuit ? { circuit: { ...mechanism.circuit, answer: mechanism.answers[0]! } } : {}), ...(mechanism.table ? { table: { ...mechanism.table, answer: mechanism.answers[0]! } } : {}) };
    case 'ai-console': {
      const inside = state.console?.disk ? state.entity(state.console.disk) : undefined;
      const info = diskInfo(inside);
      const content = inside?.mechanism?.type === 'item' ? inside.mechanism.disk : undefined;
      return {
        kind: 'console', power: state.console?.power ?? false,
        disk: info ? { ...info, text: content?.kind === 'corrupt' ? 'Données corrompues.' : content?.text, accepted: state.accepted ?? false } : undefined,
        carried: state.carried.flatMap(item => diskInfo(item) ?? []), handsFull: state.handsFull,
      };
    }
    case undefined:
    case 'decal':
      return { kind: 'read' };
    default:
      return { kind: 'direct' };
  }
}

const PANELS = new Set(['crank', 'lever', 'selector', 'keypad', 'terminal', 'ai-console']);
/** Whether E on this object may open a panel (`describe` above, or something to read): a level without any never loads the panels ahead. */
export const opensPanel = (entity: Entity) => PANELS.has(entity.mechanism?.type ?? '') || inspectable(entity);

/** Stable key of an affordance: a panel is redrawn only when it changes. */
export function affordanceKey(affordance: Affordance | undefined) {
  return JSON.stringify(affordance ?? null);
}
