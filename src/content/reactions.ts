import { CLERK_DISPLAY, CLERK_TEXT, clerkEvents } from './clerk';
import { clerkGestures } from './clerk-gestures';
import { companionEvents, companionGestures } from './companion';
import { carryRefusal, courierEvents, courierOrders } from './couriers';
import { zPetEvents, zPetOrders, zPetGestures } from './z-pet';
import { aiCastIds, type AiCastId } from './ai-cast';
import * as z from 'zod/mini';
import { animationCues, easeShape, robotCommandSchema, type RobotCommand } from './animation/schema';
import type { Entity } from './room';
import { propertyIds, type PropertyId } from './animation/properties';
import { capabilityIds, capabilityOps, taughtCapabilities } from './level-settings';
import { allowedRobotModes, robotModeIds, robotModeOps, type RobotModes } from './robot-modes';
import { artworkIds } from './surface-materials';
import { BLOCK_COPIES, numbersRead, paramKind, playedReactions } from './reaction-blocks';
import { shownMemories, textMemories } from './live-text';
import { statIds, type StatId } from './play-stats';
import { historyEndings, historyTermCounters, historyTermValue, type HistoryReader } from './player-history';
import { ZIA_AFFECTION_START, ZIA_LIMITS, ziaDirections, ziaKnows, ziaMoods, type ZiaMood, type ZiaReply } from './zia';

/**
 * Reactions of a room (schema v33, docs/45, ADR 0078): what the author writes in the atelier
 * « Orchestrer » is stored as written — « Quand » an event, « Seulement si » some states,
 * « Faire » a list of actions — and played by `runtime/reactions.ts`, a small deterministic runner
 * stepped with the simulation. Nothing is compiled into hidden blocks, nothing is read back from
 * the wiring. Closed lists only: no expression, no code.
 *
 * Memories are named values of the room (a flag, a counter, the step of a puzzle) that reactions
 * read and write; they are signals too, so objectives may watch them.
 */

const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const int = (min: number, max: number) => z.int().check(z.gte(min), z.lte(max));
const text = (min: number, max: number) => z.string().check(z.minLength(min), z.maxLength(max));
const list = <T extends z.core.SomeType>(item: T, min: number, max: number) => z.array(item).check(z.minLength(min), z.maxLength(max));
const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));

export const REACTION_LIMITS = {
  reactions: 128, memories: 64, triggers: 8, terms: 8, steps: 64, depth: 4, stepNames: 12,
  /** Lot ORCH-M (docs/173): cases of one « Choisir », objects one action commands besides the first. */
  cases: 8, also: 15, groups: 32, params: 6,
  /** Mouvements (v35, docs/46): keys of one property, properties of one mouvement, saved mouvements, threads of one reaction. */
  keys: 32, motionTracks: 6, motions: 32, threads: 16,
  /** Actions one running reaction may do in one tick: a « Répéter » without a wait stops there. */
  perTick: 256,
  /** How long « Basculer » or a pulse keeps an input on (s): enough for the slowest edge reader. */
  pulse: 0.2,
  wait: 600, every: 600,
} as const;

/** How « Afficher un message » shows it (absent: a subtitle); `big`: a word or a digit read at a glance (a count, STOP); `party`: the title, and paper confetti falling in front of the camera. */
export const sayStyles = ['title', 'note', 'party', 'big'] as const;
export type SayStyle = (typeof sayStyles)[number];
export const comparisons = ['equal', 'at-least', 'at-most'] as const;
export type Comparison = (typeof comparisons)[number];
export const comparisonWords: Readonly<Record<Comparison, string>> = { equal: 'vaut', 'at-least': 'vaut au moins', 'at-most': 'vaut au plus' };
export const compareValue = (mode: Comparison, value: number, target: number) =>
  mode === 'equal' ? Math.abs(value - target) < 1e-6 : mode === 'at-least' ? value >= target - 1e-6 : value <= target + 1e-6;

// ---- Memories -----------------------------------------------------------------------------------

/** Z-11 (greg 2026-12-12): kept between the plays of the level, on the player's machine (a counter of tries, a flag « déjà vu »…). */
const keep = z.optional(z.literal(true));
/**
 * SOUVENIR-1 (docs/238 § 8): found again in the other levels, under this name. Every level with a memory of the
 * same kind and name shares its value, on the player's machine. Absent: nothing is read nor written.
 */
const carry = z.optional(text(1, 60));
/**
 * A counter shown on the player's screen as a countdown while it is above zero (greg 2026-12-26):
 * its value is the time left, in seconds or in tenths. The level makes it go down; zero hides it.
 */
export const hudUnits = ['seconds', 'tenths'] as const;
const hud = z.optional(z.enum(hudUnits));
const memorySchema = z.discriminatedUnion('kind', [
  z.strictObject({ id, label: text(1, 60), kind: z.literal('flag'), initial: z._default(z.boolean(), false), keep, carry }),
  z.strictObject({ id, label: text(1, 60), kind: z.literal('counter'), min: z._default(int(-9999, 9999), 0), max: z._default(int(-9999, 9999), 9), initial: z._default(int(-9999, 9999), 0), keep, carry, hud }),
  /** The step of a puzzle: one of `values`; its signal is the number of the step (1 to N). */
  z.strictObject({ id, label: text(1, 60), kind: z.literal('steps'), values: list(text(1, 30), 2, REACTION_LIMITS.stepNames), initial: z.optional(text(1, 30)), keep, carry }),
]);
export type Memory = z.infer<typeof memorySchema>;
export const memoriesSchema = list(memorySchema, 0, REACTION_LIMITS.memories);

/** Whether a play may start with another value than the author's: kept from an earlier play, or from another level. */
export const outlives = (memory: Memory) => memory.keep === true || memory.carry !== undefined;

/** The value a memory starts with: its signal (a step is numbered from 1). */
export function memoryStart(memory: Memory): boolean | number {
  if (memory.kind === 'flag') return memory.initial;
  if (memory.kind === 'counter') return Math.max(memory.min, Math.min(memory.max, memory.initial));
  return Math.max(1, memory.values.indexOf(memory.initial ?? memory.values[0]!) + 1);
}

// ---- Values (lot ORCH-M, docs/173, ADR 0245) -----------------------------------------------------

/** Where a number is read: written by the author, an object, a memory (a flag counts 1 or 0), a statistic of the play. */
const operandOptions = [
  num(-1e6, 1e6),
  z.strictObject({ entity: id }),
  z.strictObject({ memory: id }),
  z.strictObject({ stat: z.enum(statIds) }),
  /** BLOCS-1 (docs/216): a number its block asks for; the copy of the block that plays holds the number itself. */
  z.strictObject({ param: id }),
] as const;
export const operandSchema = z.union([...operandOptions]);
export type Operand = z.infer<typeof operandSchema>;
/** What an action writes may also be drawn: a whole number from `random[0]` to `random[1]`. */
export const valueSchema = z.union([...operandOptions, z.strictObject({ random: z.tuple([int(-9999, 9999), int(-9999, 9999)]) })]);
export type Value = z.infer<typeof valueSchema>;

export const calcOps = ['add', 'subtract', 'multiply', 'divide', 'modulo', 'min', 'max'] as const;
export type CalcOp = (typeof calcOps)[number];
/** One operation on two numbers; a division by zero gives 0. Rounded to the thousandth, so that « vaut » stays exact. */
export function calculate(op: CalcOp, a: number, b: number): number {
  const raw = op === 'add' ? a + b : op === 'subtract' ? a - b : op === 'multiply' ? a * b : op === 'min' ? Math.min(a, b) : op === 'max' ? Math.max(a, b)
    : b === 0 ? 0 : op === 'divide' ? a / b : ((a % b) + b) % b;
  return Math.round(raw * 1000) / 1000;
}

/** States of R-01 a condition reads. */
export const robotStates = ['compact', 'tall', 'humanoid', 'lamp', 'arms', 'holding'] as const;
export type RobotState = (typeof robotStates)[number];

// ---- Conditions ---------------------------------------------------------------------------------

const also = z.optional(list(id, 1, REACTION_LIMITS.also));
/** GROUPES-1 (docs/215): the named group these objects come from; `entity` and `also` list its members, so the engine never reads it. */
const groupId = z.optional(id);
/** GROUPES-2: what waits for several objects, `all` of them or (absent) one. */
const several = { also, groupId };
const together = { ...several, all: z.optional(z.literal(true)) };

/**
 * A state read when a reaction is triggered (or awaited): an object or a memory that is on or off,
 * a number compared to a value, a memory at a step, an animation running or done.
 */
const isTerm = { entity: id, is: z.boolean() }, comparedTerm = { entity: id, compare: z.enum(comparisons), value: num(-1e6, 1e6) };
const otherTerms = [
  z.strictObject({ memory: id, is: z.boolean() }),
  z.strictObject({ memory: id, compare: z.enum(comparisons), value: num(-1e6, 1e6) }),
  z.strictObject({ memory: id, step: text(1, 30) }),
  z.strictObject({ clip: id, is: z.enum(['running', 'done', 'idle']) }),
  /** Z-10 (greg answer 483): ZIA is in this mood (her messages and « ZIA répond » change it). */
  z.strictObject({ ziaMood: z.enum(ziaMoods), is: z.boolean(),
    /** Lot ORCH-IA (docs/124, optional): whose mood is read, one AI of the cast (absent: ZIA). */
    who: z.optional(z.enum(aiCastIds)) }),
  /** Z-11 (greg 2026-12-12): what the player did in earlier plays of this level (kept on their machine). */
  z.strictObject({ played: z.enum(historyTermCounters), compare: z.enum(comparisons), value: num(0, 1e6) }),
  z.strictObject({ lastEnding: z.enum(historyEndings), is: z.boolean() }),
  /** Z-12: a statistic of this play (shocks, jumps, distance…) compared to a value. */
  z.strictObject({ stat: z.enum(statIds), compare: z.enum(comparisons), value: num(0, 1e6) }),
  /** ZA-4: her affection for R-01 (0 to 100, 50 at first) compared to a value. */
  z.strictObject({ ziaAffection: z.enum(comparisons), value: num(0, 100),
    /** Lot ALL-IA (optional): whose affection is read, one AI of the cast (absent: ZIA). */
    who: z.optional(z.enum(aiCastIds)) }),
  /** ZA-6: how many times the player's words called one of her keywords (or a family, `#id`). */
  z.strictObject({ ziaHeard: z.string().check(z.regex(/^#?[a-z][a-z0-9-]{0,39}$/)), compare: z.enum(comparisons), value: num(0, 999),
    /** Lot ALL-IA (optional): whose conversation is counted, one AI of the cast (absent: ZIA). */
    who: z.optional(z.enum(aiCastIds)) }),
] as const;
export const termSchema = z.union([z.strictObject(isTerm), z.strictObject(comparedTerm), ...otherTerms]);
/** The terms the terminals and ZIA's keywords share with Orchestrer. */
export type LeafTerm = z.infer<typeof termSchema>;
/** GROUPES-3 (docs/215): a state read on several objects at once. Lot ORCH-M: two values compared, a state of R-01. */
const leafTerms = [
  z.strictObject({ ...isTerm, ...together }),
  z.strictObject({ ...comparedTerm, ...together }),
  ...otherTerms,
  z.strictObject({ a: operandSchema, compare: z.enum(comparisons), b: operandSchema }),
  z.strictObject({ robot: z.enum(robotStates), is: z.boolean() }),
] as const;
const conditionMode = {
  /** `all`: every term; `any`: one at least; `at-least`: `count` of them. */
  mode: z._default(z.enum(['all', 'any', 'at-least']), 'all'),
  count: z.optional(int(1, REACTION_LIMITS.terms)),
};
/** Lot ORCH-M: a group of conditions counted as one, or its contrary (`is: false`). One level: « (A et B) ou (C et D) ». */
const groupTerm = z.strictObject({ is: z.boolean(), group: z.strictObject({ ...conditionMode, terms: list(z.union([...leafTerms]), 1, REACTION_LIMITS.terms) }) });
export type Term = z.infer<(typeof leafTerms)[number]> | z.infer<typeof groupTerm>;

/** The objects a term reads: the first, then the others of its list. */
export const termObjects = (term: Term): readonly string[] => ('entity' in term ? [term.entity, ...(term.also ?? [])] : []);

/** What a term reads (the reactions' runner, the terminals' engine and the Lab's simulator). */
export interface TermReader {
  /** The signal of an object (and of a memory: memories are signals of the room too). */
  signal(entity: string): boolean | number | undefined;
  memory(id: string): boolean | number | undefined;
  /** The declaration of a memory (steps are read by name). */
  declared(id: string): Memory | undefined;
  clip(id: string): 'idle' | 'playing' | 'paused' | 'done' | undefined;
  /** Z-10: ZIA's mood (absent: calm); ORCH-IA: the mood of another AI of the cast when `who` names her. */
  ziaMood?(who?: AiCastId): ZiaMood;
  /** Z-11: the player's history of this level (absent: a first play). */
  history?(): HistoryReader | undefined;
  /** Z-12: a statistic of this play (0 when not recorded). */
  stat?(id: StatId): number;
  /** ZA-4: her affection for R-01 (absent: 50). */
  ziaAffection?(who?: AiCastId): number;
  /** ZA-6: how often a keyword answered (or a family was heard, `#id`); absent: 0. */
  ziaHeard?(id: string, who?: AiCastId): number;
  /** Lot ORCH-M: a state of R-01 (absent: no). */
  robot?(state: RobotState): boolean;
}

/** The number an operand reads now; a yes counts 1, a no (or nothing) 0. */
export function operandValue(operand: Operand, read: TermReader): number {
  if (typeof operand === 'number') return operand;
  if ('param' in operand) return 0;
  const value = 'stat' in operand ? read.stat?.(operand.stat) : 'entity' in operand ? read.signal(operand.entity) : read.memory(operand.memory);
  return typeof value === 'number' ? value : value === true ? 1 : 0;
}

/** Whether a condition holds: its terms counted. */
export function conditionHolds(condition: Condition, read: TermReader): boolean {
  let met = 0;
  for (const term of condition.terms) if (termHolds(term, read)) met++;
  return condition.mode === 'all' ? met === condition.terms.length : met >= (condition.mode === 'any' ? 1 : condition.count ?? 1);
}

/**
 * Whether one state holds: the single evaluation of a term, shared by Orchestrer and the
 * terminals (docs/47 § 9: no second implementation of the conditions).
 */
export function termHolds(term: Term, read: TermReader): boolean {
  if ('group' in term) return conditionHolds(term.group, read) === term.is;
  if ('a' in term) return compareValue(term.compare, operandValue(term.a, read), operandValue(term.b, read));
  if ('robot' in term) return (read.robot?.(term.robot) ?? false) === term.is;
  if ('ziaMood' in term) return ((read.ziaMood?.(term.who ?? 'zia') ?? 'neutral') === term.ziaMood) === term.is;
  if ('played' in term) return compareValue(term.compare, historyTermValue(read.history?.(), term.played), term.value);
  if ('stat' in term) return compareValue(term.compare, read.stat?.(term.stat) ?? 0, term.value);
  if ('ziaAffection' in term) return compareValue(term.ziaAffection, read.ziaAffection?.(term.who ?? 'zia') ?? ZIA_AFFECTION_START, term.value);
  if ('ziaHeard' in term) return compareValue(term.compare, read.ziaHeard?.(term.ziaHeard, term.who ?? 'zia') ?? 0, term.value);
  if ('lastEnding' in term) return ((read.history?.()?.history.ending ?? 'none') === term.lastEnding) === term.is;
  if ('clip' in term) {
    const status = read.clip(term.clip) ?? 'idle';
    return term.is === 'running' ? status === 'playing' || status === 'paused' : term.is === 'done' ? status === 'done' : status === 'idle';
  }
  if ('entity' in term && term.also) {
    const { also: others, all: every, ...one } = term;
    const holds = (entity: string) => termHolds({ ...one, entity }, read);
    return every ? holds(term.entity) && others.every(holds) : holds(term.entity) || others.some(holds);
  }
  const value = 'entity' in term ? read.signal(term.entity) : read.memory(term.memory);
  if ('is' in term) return (value === true) === term.is;
  if ('step' in term) {
    const memory = read.declared(term.memory);
    return memory?.kind === 'steps' && value === memory.values.indexOf(term.step) + 1;
  }
  return typeof value === 'number' && compareValue(term.compare, value, term.value);
}

export const conditionSchema = z.strictObject({ ...conditionMode, terms: list(z.union([...leafTerms, groupTerm]), 1, REACTION_LIMITS.terms) });
export type Condition = Omit<z.infer<typeof conditionSchema>, 'terms'> & { terms: Term[] };

/** Every term of a condition, those of its groups included (the group itself is not given). */
export function* conditionTerms(condition: Pick<Condition, 'terms'> | undefined): Generator<Exclude<Term, { group: unknown }>> {
  for (const term of condition?.terms ?? []) if ('group' in term) yield* conditionTerms(term.group); else yield term;
}
/** The objects and memories a term names, the values it compares included. */
export function termNames(term: Term): { readonly entity?: string; readonly memory?: string }[] {
  if ('group' in term) return term.group.terms.flatMap(termNames);
  if ('a' in term) return [term.a, term.b].flatMap((item): { entity?: string; memory?: string }[] => (typeof item === 'object' && !('param' in item) && !('stat' in item) ? [item] : []));
  return 'entity' in term ? termObjects(term).map(entity => ({ entity })) : 'memory' in term ? [{ memory: term.memory }] : [];
}

// ---- Triggers -----------------------------------------------------------------------------------

/**
 * Events a programmable terminal publishes (v41, docs/47), as Orchestrer and the bus name them.
 * Instants, never states: `accepted` says an answer was accepted, not that a door is open.
 */
export const terminalEvents = [
  'connected', 'disconnected', 'command', 'choice', 'accepted', 'rejected', 'shown', 'hint',
  'dialogue-start', 'dialogue-end', 'variable', 'mode', 'received',
  /** v45 (docs/49): a thread of discussion is told (its id as detail). */
  'topic',
] as const;
export type TerminalEvent = (typeof terminalEvents)[number];
/** How the atelier phrases a terminal event (« quand le terminal … »). */
export const terminalEventWords: Readonly<Record<TerminalEvent, string>> = {
  connected: 'reçoit une connexion', disconnected: 'est quitté', command: 'reçoit une commande', choice: 'reçoit un choix',
  accepted: 'accepte une réponse', rejected: 'refuse une réponse', shown: 'affiche un message', hint: 'donne un indice',
  'dialogue-start': 'commence un dialogue', 'dialogue-end': 'termine un dialogue', variable: 'change une variable',
  mode: 'change de mode', received: 'reçoit un signal', topic: 'raconte un fil de discussion',
};

/** What Orchestrer may ask of a terminal (v41): messages, dialogues, modes, commands, hints… */
export const terminalOps = [
  'say', 'append', 'dialogue', 'mode', 'enable-command', 'disable-command', 'unlock-hint', 'face', 'image',
  'power-on', 'power-off', 'lock', 'unlock', 'reset', 'close', 'set-var',
] as const;
export type TerminalOp = (typeof terminalOps)[number];
export const terminalOpWords: Readonly<Record<TerminalOp, string>> = {
  say: 'Faire dire', append: 'Ajouter à l’historique de', dialogue: 'Lancer un dialogue sur', mode: 'Changer le mode de',
  'enable-command': 'Activer une commande de', 'disable-command': 'Désactiver une commande de', 'unlock-hint': 'Débloquer un indice de',
  face: 'Changer l’expression de', image: 'Afficher une image sur', 'power-on': 'Allumer', 'power-off': 'Éteindre', lock: 'Verrouiller',
  unlock: 'Déverrouiller', reset: 'Réinitialiser la session de', close: 'Fermer l’interaction avec', 'set-var': 'Modifier une variable de',
};

/** What a capsule publishes to the reactions: R-01 starts charging, its battery is full. */
export const capsuleEvents = ['charging', 'charged'] as const;
export type CapsuleEvent = (typeof capsuleEvents)[number];
export const capsuleEventWords: Readonly<Record<CapsuleEvent, string>> = { charging: 'commence à recharger R-01', charged: 'a rechargé R-01 (batterie pleine)' };

/** SLIME-1 (docs/147): what a slime publishes to the reactions, whatever its temper. */
export const slimeEvents = ['sees', 'loses', 'touches', 'home', 'jumps', 'aims', 'fires', 'hits'] as const;
export type SlimeEvent = (typeof slimeEvents)[number];
export const slimeEventWords: Readonly<Record<SlimeEvent, string>> = { sees: 'voit R-01', loses: 'perd R-01 de vue', touches: 'touche R-01', home: 'est rentré chez lui', jumps: 'saute', aims: 'vise R-01', fires: 'tire au laser', hits: 'touche R-01 au laser' };
/** SLIME-4: those only a slime with its cannons publishes. */
export const slimeEventsOf = (slime: { readonly laser?: unknown }) => slimeEvents.filter(event => slime.laser || !['aims', 'fires', 'hits'].includes(event));
/** SLIME-2: what a reaction asks of a slime. */
export const slimeOrders = ['sleep', 'wake', 'home', 'hop', 'leap'] as const;
export type SlimeOrder = (typeof slimeOrders)[number];
export const slimeOrderWords: Readonly<Record<SlimeOrder, string>> = { sleep: 'Endormir', wake: 'Réveiller', home: 'Renvoyer chez lui', hop: 'Petit saut', leap: 'Grand saut' };

/** Lot ORCH-M: the same order given to other objects that have this input, at the same instant. */
/** GROUPES-2 (docs/215): the same event awaited from other objects: from any of them, or (`all`) once every one is there. */

/** An instant: never « while ». Several triggers of one reaction mean « one or the other ». */
const triggerSchema = z.discriminatedUnion('on', [
  /** The player operated it (E, a step chosen, a number entered, an answer given). */
  z.strictObject({ on: z.literal('activated'), entity: id, ...several }),
  /** A yes/no signal turns on (`turns-on`) or off; `held`: stayed on `seconds`. */
  z.strictObject({ on: z.literal('turns-on'), entity: id, ...together }),
  z.strictObject({ on: z.literal('turns-off'), entity: id, ...together }),
  z.strictObject({ on: z.literal('held'), entity: id, seconds: num(0.1, REACTION_LIMITS.wait), ...together }),
  /** A number changes, or comes to satisfy a comparison. */
  z.strictObject({ on: z.literal('changes'), entity: id, ...several }),
  z.strictObject({ on: z.literal('reaches'), entity: id, compare: z.enum(comparisons), value: num(-1e6, 1e6), ...together }),
  z.strictObject({ on: z.literal('clip-starts'), clip: id }),
  z.strictObject({ on: z.literal('clip-ends'), clip: id }),
  z.strictObject({ on: z.literal('level-starts') }),
  z.strictObject({ on: z.literal('objectives-done') }),
  z.strictObject({ on: z.literal('memory-changes'), memory: id }),
  z.strictObject({ on: z.literal('memory-reaches'), memory: id, compare: z.enum(comparisons), value: num(-1e6, 1e6) }),
  z.strictObject({ on: z.literal('memory-step'), memory: id, step: text(1, 30) }),
  z.strictObject({ on: z.literal('message'), message: id }),
  z.strictObject({ on: z.literal('every'), seconds: num(0.1, REACTION_LIMITS.every) }),
  /** AUTO (docs/97): a statistic of the play comes to satisfy a comparison (5 bumps, 1 fall of more than 2 m…). */
  z.strictObject({ on: z.literal('stat-reaches'), stat: z.enum(statIds), compare: z.enum(comparisons), value: num(0, 1e6) }),
  /** Lot ORCH-IA (docs/124): an AI of the cast (absent: ZIA) comes into this mood (« quand Roux devient boudeuse »). */
  z.strictObject({ on: z.literal('mood-becomes'), mood: z.enum(ziaMoods), who: z.optional(z.enum(aiCastIds)) }),
  /** Lot ORCH-IA-2 (docs/124 § 2): the affection of an AI of the cast (absent: ZIA) comes to satisfy a comparison. */
  z.strictObject({ on: z.literal('affection-reaches'), compare: z.enum(comparisons), value: num(0, 100), who: z.optional(z.enum(aiCastIds)) }),
  /**
   * v41 (docs/47): something happened at a programmable terminal. `detail` narrows it: the
   * command, choice, dialogue, hint, mode or variable concerned (any when absent).
   */
  z.strictObject({ on: z.literal('terminal'), terminal: id, event: z.enum(terminalEvents), detail: z.optional(text(1, 64)) }),
  /**
   * HJ-5 (greg's answer 344): R-01 starts charging on a capsule (`charging`), or its battery
   * becomes full there (`charged`).
   */
  z.strictObject({ on: z.literal('capsule'), entity: id, event: z.enum(capsuleEvents), ...several }),
  /** SLIME-1 (docs/147): a slime sees R-01, loses it or touches it. */
  z.strictObject({ on: z.literal('slime'), entity: id, event: z.enum(slimeEvents), ...several }),
  /** CHIEN-1 (docs/201): a quadruped sees R-01 come or go, or is stopped by it on its route. */
  z.strictObject({ on: z.literal('companion'), entity: id, event: z.enum(companionEvents), ...several }),
  /** ROBOTS-3 (docs/229): a mobile robot joins R-01 or loses it, takes its crate or puts it down, cannot go, is back. */
  z.strictObject({ on: z.literal('courier'), entity: id, event: z.enum(courierEvents), ...several }),
  /** CLERK-1 (docs/197): a counter receives R-01, turns it down, or saw it leave by an exit. */
  z.strictObject({ on: z.literal('clerk'), entity: id, event: z.enum(clerkEvents), ...several }),
  /** Z-PET-1 (docs/199): a Z-PET wakes up, sees R-01, is touched, sees it leave, falls asleep. */
  z.strictObject({ on: z.literal('z-pet'), entity: id, event: z.enum(zPetEvents), ...several }),
  /** Docs/165: a laser shot stops on it (R-01's, or that of an object that fires). Docs/238 § 8: with an armour, the last one it takes; `hit`: each one that counts; `parried`: one that does not. */
  z.strictObject({ on: z.literal('shot'), entity: id, how: z.optional(z.enum(['hit', 'parried'])), ...several }),
  /** Lot ORCH-M: a whole condition comes true (« quand les deux plaques sont chargées et que R-01 est replié »). */
  z.strictObject({ on: z.literal('becomes-true'), if: conditionSchema }),
]);
export type Trigger = z.infer<typeof triggerSchema>;
/** The objects a trigger waits for: the first, then the others of its list. */
export const triggerObjects = (trigger: Trigger): readonly string[] => ('entity' in trigger ? [trigger.entity, ...(trigger.also ?? [])] : []);
/** The trigger as each of its objects makes it, one by one. */
export const eachTrigger = (trigger: Trigger): Trigger[] => ('entity' in trigger && trigger.also ? triggerObjects(trigger).map(entity => ({ ...trigger, entity })) : [trigger]);

// ---- Actions ------------------------------------------------------------------------------------

const clipCommands = ['play', 'stop', 'pause', 'resume', 'rewind'] as const;
export type ClipCommand = (typeof clipCommands)[number];

/**
 * When an action starts (v35, docs/46 § 6.2): after the one above has ended (the default), or
 * `with` it; `delay` seconds later in both cases. Actions that start together form a group, and
 * the action after the group waits for all of them.
 */
const timing = {
  start: z.optional(z.literal('with')),
  delay: z.optional(num(0.05, 600)),
};
const step = <S extends Record<string, z.core.SomeType>>(shape: S) => z.strictObject({ ...shape, ...timing });

/** One key of a mouvement: time from the start of the action (s), value, how it is reached. */
const motionKey = z.strictObject({
  t: num(0, 600),
  v: z.union([z.number(), z.boolean(), z.string().check(z.regex(/^#[0-9a-f]{6}$/i)), list(z.number(), 2, 3)]),
  ease: z.optional(easeShape),
});
/** The keys of one property of the registry; values as the tracks of « Animer » write them. */
const motionTrack = z.strictObject({ property: z.enum(propertyIds), keys: list(motionKey, 1, 32) });
const point = z.tuple([num(-100, 100), num(-100, 100), num(-100, 100)]);
const motionShape = {
  tracks: list(motionTrack, 1, 6),
  /** Rotation and scale turn about this point (m from the object's centre). */
  pivot: z.optional(point),
  /** Positions: rounds the path through the keys. */
  path: z.optional(z.literal('smooth')),
};
/** A mouvement saved under a name (docs/46 § 6.7): played on any object that takes its properties. */
const motionSchema = z.strictObject({ id, label: text(1, 60), ...motionShape });
export type Motion = z.infer<typeof motionSchema>;
export const motionsSchema = list(motionSchema, 0, 32);
export type MotionTrack = z.infer<typeof motionTrack>;
export type MotionKey = z.infer<typeof motionKey>;

const objectGroupSchema = z.strictObject({ id, label: text(1, 60), members: list(id, 1, REACTION_LIMITS.also + 1) });
/** Objects under one name, that actions command together. */
export type ObjectGroup = z.infer<typeof objectGroupSchema>;
export const objectGroupsSchema = list(objectGroupSchema, 0, REACTION_LIMITS.groups);

/** BLOCS-1 (docs/216, ADR 0288): what a block asks for; its own value plays when a call gives none. */
const blockParam = z.union([
  z.strictObject({ id, label: text(1, 40), entity: id }),
  z.strictObject({ id, label: text(1, 40), memory: id }),
  z.strictObject({ id, label: text(1, 40), value: num(-9999, 9999) }),
]);
export type BlockParam = z.infer<typeof blockParam>;
const callArg = z.union([
  z.strictObject({ param: id, entity: id }),
  z.strictObject({ param: id, memory: id }),
  /** A number, or one the calling block was given itself. */
  z.strictObject({ param: id, value: z.union([num(-9999, 9999), z.strictObject({ param: id })]) }),
]);
export type CallArg = z.infer<typeof callArg>;

/** Actions without a list inside. */
const simpleSteps = [
  /** Holds a yes/no input of an object: « Ouvrir », « Allumer » (on), « Fermer », « Éteindre » (off). */
  step({ do: z.literal('set'), entity: id, input: id, value: z.boolean(), also, groupId }),
  /** « Basculer »: the input takes the other value. */
  step({ do: z.literal('toggle'), entity: id, input: id, also, groupId }),
  /** A short yes (`REACTION_LIMITS.pulse`): « Imprimer », « Faire l'annonce ». */
  step({ do: z.literal('pulse'), entity: id, input: id, also, groupId }),
  /** A number input: « Mettre au cran 3 », « Régler la vitesse à 0,8 ». */
  step({ do: z.literal('set-number'), entity: id, input: id, value: num(-1e6, 1e6), also, groupId,
    /** Lot ORCH-M: read when the action is done, instead of `value`. */
    from: z.optional(valueSchema) }),
  step({ do: z.literal('wait'), seconds: num(0.05, REACTION_LIMITS.wait),
    /** Lot ORCH-M: how long, read when the wait starts, instead of `seconds`. */
    from: z.optional(valueSchema) }),
  /** Holds until the condition is true (checked every tick). */
  step({ do: z.literal('wait-until'), until: conditionSchema }),
  step({ do: z.literal('wait-clip'), clip: id }),
  step({ do: z.enum(clipCommands), clip: id }),
  step({ do: z.literal('sound'), cue: z.enum(animationCues) }),
  /** A message shown to the player as a subtitle, `seconds` long. */
  step({ do: z.literal('say'), text: text(1, 200), seconds: z._default(num(0.5, 30), 4), style: z.optional(z.enum(sayStyles)) }),
  step({ do: z.literal('set-memory'), memory: id, value: z.union([z.boolean(), num(-9999, 9999), text(1, 30)]) }),
  step({ do: z.literal('add-memory'), memory: id, value: num(-9999, 9999) }),
  step({ do: z.literal('toggle-memory'), memory: id }),
  /** Lot ORCH-M: a counter takes a value, or the result of one operation on two (« Total = cran du levier × 3 »). */
  step({ do: z.literal('calc'), memory: id, a: valueSchema, op: z.optional(z.enum(calcOps)), b: z.optional(valueSchema) }),
  /** Lot ORCH-M: starts another reaction, a block written once and used by several; `wait`: goes on when it has ended. */
  step({ do: z.literal('call'), reaction: id, wait: z.optional(z.literal(true)),
    /** BLOCS-1: what takes the place of the block's own objects, memories and numbers. */
    with: z.optional(list(callArg, 1, REACTION_LIMITS.params)) }),
  /** Received by the reactions « Quand « X » est envoyé », on the next tick. */
  step({ do: z.literal('send'), message: id }),
  /** Ends a reaction that is running (this one when `reaction` is absent). */
  step({ do: z.literal('stop-reaction'), reaction: z.optional(id) }),
  /** Mouvement (v35, docs/46 § 6.5): keys of properties of one object, played by the animation engine. */
  step({ do: z.literal('animate'), entity: id, ...motionShape }),
  /** A behaviour of the library on one object: for `for` seconds, until this reaction ends, or until stopped. */
  step({
    do: z.literal('behave'), entity: id, behaviour: id, property: z.enum(propertyIds),
    params: z._default(z.record(z.string().check(z.regex(/^[a-z][a-zA-Z0-9]{0,23}$/)), z.union([z.number(), z.boolean(), z.string().check(z.maxLength(32)), list(z.number(), 2, 3)])), {}),
    for: z.union([num(0.1, 600), z.enum(['reaction', 'always'])]),
  }),
  /** Ends the mouvements of reactions on an object: it is back as the room places it. */
  step({ do: z.literal('stop-motion'), entity: id }),
  /** A saved mouvement played on an object. */
  step({ do: z.literal('motion'), motion: id, entity: id }),
  /**
   * The camera shows something (v35, docs/46 § 6.8) for `seconds`, then gives the view back. `of`:
   * an object or R-01, framed by `framing`; or `camera`: a virtual camera of « Animer ».
   */
  step({
    do: z.literal('shot'), of: z.optional(z.union([z.literal('robot'), id])), camera: z.optional(id),
    framing: z._default(z.enum(['wide', 'medium', 'close', 'follow', 'orbit']), 'medium'),
    seconds: num(0.5, 60),
    /** Glides from the shot just before instead of cutting. */
    glide: z.optional(z.literal(true)),
  }),
  /** Gives the view back to the player before the end of a shot. */
  step({ do: z.literal('camera-back') }),
  /** One action of R-01, through its real capabilities. */
  step({ do: z.literal('robot'), action: robotCommandSchema }),
  /**
   * v41 (docs/47): an order to a programmable terminal. `target` names its command, hint,
   * dialogue or variable; `text` is the message, the face, the mode, the image or the value.
   */
  step({ do: z.literal('terminal'), terminal: id, op: z.enum(terminalOps), target: z.optional(id), text: z.optional(text(1, 400)) }),
  /**
   * A capability of R-01 changes (v40, ADR 0087): made known or hidden in the HUD, broken or
   * repaired, switched off or back on, installed as its floppy would. Never past the level's `off`.
   */
  step({ do: z.literal('capability'), capability: z.enum(capabilityIds), op: z.enum(capabilityOps) }),
  /**
   * « ZIA écrit » (lots Z-3 to Z-7, docs/72 § 7): a message of ZIA, its text or one of her generic
   * lines (`say`, drawn in her mood's tone), her mood (alone: she only changes mood), up to four
   * answers (each sends a message to the reactions), a picture of the game. Where R-01 has her
   * network she opens her notification; without it she speaks through the nearest speaker.
   */
  step({
    do: z.literal('zia'), text: z.optional(text(1, 200)), say: z.optional(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/))), mood: z.optional(z.enum(ziaMoods)),
    choices: z.optional(list(z.strictObject({ label: text(1, 40), send: id }), 1, ZIA_LIMITS.choices)),
    image: z.optional(z.enum(artworkIds)),
    /** Z-10: the direction she shows (a big symbol; `{dir}` of her line). */
    direction: z.optional(z.enum(ziaDirections)),
    /** ZA-4 (greg's answer 488): how much this changes her affection for R-01 (−100 to +100). */
    affection: z.optional(int(-100, 100)),
    /** Lot IA-3 (docs/96, optional): who of the cast writes (absent: ZIA); her own mood, no affection but ZIA's. */
    who: z.optional(z.enum(aiCastIds)),
  }),
  /**
   * Her network everywhere (0 to 3), or back to each room's own (`rooms`): a breakdown, a repair (Z-4).
   * RESEAU-2 (docs/213): with `room`, in this room of the plan only.
   */
  step({ do: z.literal('zia-network'), value: z.union([int(0, 3), z.literal('rooms')]), room: z.optional(id) }),
  /** Lot DG-1 (docs/98): starts a dialogue of the level's AIs (`room.dialogues`); ignored while it runs. */
  step({ do: z.literal('dialogue'), dialogue: id }),
  /** Lot Z-13: a score board comes on (again: its random lines change); `board` absent: every one. */
  step({ do: z.literal('scores'), board: z.optional(id) }),
  /** LIENS-15 (docs/140): the play is lost; the end screen says `text`, then the level starts again from zero. */
  step({ do: z.literal('lose'), text: z.optional(text(1, 80)) }),
  /** SLIME-2 (docs/147): a slime falls asleep until woken, wakes up, goes back to its place, or jumps on the spot (SLIME-3). */
  step({ do: z.literal('slime'), entity: id, order: z.enum(slimeOrders) }),
  /** CHIEN-1 (docs/201): a quadruped makes a gesture, for `seconds` (absent: once). */
  step({ do: z.literal('companion'), entity: id, gesture: z.enum(companionGestures), seconds: z.optional(num(0.5, 60)) }),
  /** ROBOTS-3 (docs/229): a mobile robot follows R-01, stays, goes back, carries `load` to `to` (absent: those of its sheet), or puts it down. */
  step({ do: z.literal('courier'), entity: id, order: z.enum(courierOrders), load: z.optional(id), to: z.optional(id) }),
  /** CLERK-2 (docs/197 § 7): a counter makes a gesture, or shows a text on its display, for `seconds` (absent: as long as the gesture). */
  step({ do: z.literal('clerk'), entity: id, gesture: z.optional(z.enum(clerkGestures)), text: z.optional(z.string().check(z.minLength(1), z.maxLength(CLERK_DISPLAY), z.regex(CLERK_TEXT))), seconds: z.optional(num(0.5, 60)) }),
  /** Z-PET-1 (docs/199): a Z-PET makes a gesture and says what goes with it; asleep until told to wake up. */
  step({ do: z.literal('z-pet'), entity: id, gesture: z.optional(z.enum(zPetGestures)), order: z.optional(z.enum(zPetOrders)) }),
  /** ADR 0255: a mode the level locks (`robotModes.locked`) is unlocked, or an allowed one locked (never the compact tank). */
  step({ do: z.literal('robot-mode'), mode: z.enum(robotModeIds), op: z.enum(robotModeOps) }),
  /** ADR 0255: a push-block goes to the place of `at` (its foot), or back to its own; it waits until that place is free. */
  step({ do: z.literal('place-block'), entity: id, at: z.optional(id) }),
] as const;

export const chooseModes = ['first', 'random', 'turn'] as const;
export type ChooseMode = (typeof chooseModes)[number];

/** Lists inside lists, `REACTION_LIMITS.depth` levels at most (the schema is written out level by level). */
function stepSchema(depth: number): z.ZodMiniType {
  const inner = depth > 1 ? list(stepSchema(depth - 1), 1, REACTION_LIMITS.steps) : undefined;
  return inner ? z.discriminatedUnion('do', [
    ...simpleSteps,
    /** `times`: 1 to 99, or « forever » (the runner stops a turn without any wait). */
    step({ do: z.literal('repeat'), times: z.union([int(1, 99), z.literal('forever')]), steps: inner,
      /** Lot ORCH-M: read before each turn; the loop ends as soon as it holds. */
      until: z.optional(conditionSchema) }),
    /** Lot ORCH-M: one of several lists: the first whose condition holds, one at random, or each in turn. */
    step({
      do: z.literal('choose'), by: z.enum(chooseModes),
      cases: list(z.strictObject({ if: z.optional(conditionSchema), steps: inner }), 1, REACTION_LIMITS.cases),
      else: z.optional(inner),
    }),
    step({ do: z.literal('if'), if: conditionSchema, then: inner, else: z.optional(inner) }),
  ]) : z.discriminatedUnion('do', [...simpleSteps]);
}

type SimpleStep = z.infer<(typeof simpleSteps)[number]>;
export interface Timing { readonly start?: 'with' | undefined; readonly delay?: number | undefined }
export type Step = SimpleStep
  | ({ readonly do: 'repeat'; readonly times: number | 'forever'; readonly steps: readonly Step[]; readonly until?: Condition | undefined } & Timing)
  | ({ readonly do: 'choose'; readonly by: ChooseMode; readonly cases: readonly ChooseCase[]; readonly else?: readonly Step[] | undefined } & Timing)
  | ({ readonly do: 'if'; readonly if: Condition; readonly then: readonly Step[]; readonly else?: readonly Step[] | undefined } & Timing);
export interface ChooseCase { readonly if?: Condition | undefined; readonly steps: readonly Step[] }
export type { RobotCommand, PropertyId };

export const rerunModes = ['ignore', 'restart', 'queue'] as const;
export type Rerun = (typeof rerunModes)[number];

const reactionSchema = z.strictObject({
  id,
  label: text(1, 80),
  /** The puzzle it belongs to, named by the author (groups the list of the atelier). */
  group: z.optional(text(1, 40)),
  /** None (lot ORCH-M): a block, played only when another reaction calls it. */
  when: list(triggerSchema, 0, REACTION_LIMITS.triggers),
  /** BLOCS-1: what a call may change in this block. */
  params: z.optional(list(blockParam, 1, REACTION_LIMITS.params)),
  if: z.optional(conditionSchema),
  do: list(stepSchema(REACTION_LIMITS.depth), 1, REACTION_LIMITS.steps),
  /** Triggered again while it runs: ignored, started again from its first action, or once more after. */
  rerun: z._default(z.enum(rerunModes), 'ignore'),
  /** Plays once per game at most. */
  once: z.optional(z.literal(true)),
  /** A reaction turned off is kept but never triggered. */
  enabled: z.optional(z.literal(false)),
  /** « Prendre la main » (v35): while it runs, the player may not drive (`move`) or do anything (`all`). */
  lock: z.optional(z.enum(['move', 'all'])),
});
export type Reaction = Omit<z.infer<typeof reactionSchema>, 'do'> & { readonly do: readonly Step[] };
export const reactionsSchema = list(reactionSchema, 0, REACTION_LIMITS.reactions) as unknown as z.ZodMiniType<Reaction[], unknown>;

// ---- Walking a list of steps --------------------------------------------------------------------

/** The name of a list inside an action, in the paths of the atelier. */
export type StepListKey = 'steps' | 'then' | 'else' | `case-${number}`;
/** The lists inside an action, in reading order. The one place that knows which actions hold some. */
export function innerLists(step: Step): (readonly [StepListKey, readonly Step[]])[] {
  if (step.do === 'repeat') return [['steps', step.steps]];
  if (step.do !== 'if' && step.do !== 'choose') return [];
  return [
    ...(step.do === 'if' ? [['then', step.then] as const] : step.cases.map((item, index) => [`case-${index}`, item.steps] as const)),
    ...(step.else ? [['else', step.else] as const] : []),
  ];
}
/** The action with its list `key` replaced (immutably). */
export function withInner<S extends Step>(step: S, key: StepListKey, steps: readonly Step[]): S {
  if (step.do === 'choose' && key.startsWith('case-')) return { ...step, cases: step.cases.map((item, index) => (`case-${index}` === key ? { ...item, steps } : item)) };
  return { ...step, [key]: steps };
}
/** Every step, nested ones included, in reading order, with its depth. */
export function* walkSteps(steps: readonly Step[], depth = 1): Generator<{ step: Step; depth: number }> {
  for (const step of steps) {
    yield { step, depth };
    for (const [, inner] of innerLists(step)) yield* walkSteps(inner, depth + 1);
  }
}

/** The actions with each one changed by `change`, nested ones first; an untouched list stays the same object. */
export function mapSteps(steps: readonly Step[], change: (step: Step) => Step): readonly Step[] {
  let same = true;
  const next = steps.map(step => {
    const made = change(innerLists(step).reduce((outer, [key, inner]) => {
      const mapped = mapSteps(inner, change);
      return mapped === inner ? outer : withInner(outer, key, mapped);
    }, step));
    if (made !== step) same = false;
    return made;
  });
  return same ? steps : next;
}

/** The conditions of one action: « Si », « Attendre que », « jusqu'à ce que », the cases of « Choisir ». */
export function stepConditions(step: Step): Condition[] {
  if (step.do === 'if') return [step.if];
  if (step.do === 'wait-until') return [step.until];
  if (step.do === 'repeat') return step.until ? [step.until] : [];
  return step.do === 'choose' && step.by === 'first' ? step.cases.flatMap(item => (item.if ? [item.if] : [])) : [];
}
/** The values one action reads when it is done. */
export function stepValues(step: Step): Value[] {
  if (step.do === 'calc') return [step.a, ...(step.op && step.b !== undefined ? [step.b] : [])];
  return (step.do === 'set-number' || step.do === 'wait') && step.from !== undefined ? [step.from] : [];
}
/** The objects one action commands through an input: the first, then those it is also given to. */
export function commandedObjects(step: Step): readonly string[] {
  return step.do === 'set' || step.do === 'toggle' || step.do === 'pulse' || step.do === 'set-number' ? [step.entity, ...(step.also ?? [])] : [];
}

/** Every condition a reaction reads: its own, those of « Si » and « Attendre que ». */
export function* reactionConditions(reaction: Pick<Reaction, 'if' | 'do'> & Partial<Pick<Reaction, 'when'>>): Generator<Condition> {
  for (const trigger of reaction.when ?? []) if (trigger.on === 'becomes-true') yield trigger.if;
  if (reaction.if) yield reaction.if;
  for (const { step } of walkSteps(reaction.do)) yield* stepConditions(step);
}
/** The objects and memories a reaction reads as states or numbers (its conditions, its values). */
export function readNames(reaction: Pick<Reaction, 'when' | 'if' | 'do'>) {
  return [
    ...[...reactionConditions(reaction)].flatMap(condition => condition.terms.flatMap(termNames)),
    ...[...walkSteps(reaction.do)].flatMap(({ step }) => stepValues(step)).flatMap((value): { entity?: string; memory?: string }[] => (typeof value === 'object' ? [value as { entity?: string; memory?: string }] : [])),
  ];
}

/** The inputs of objects that reactions command: `entity/input`, with the type of the value. */
export function commandedInputs(reactions: readonly Pick<Reaction, 'do'>[]): Map<string, 'boolean' | 'number'> {
  const inputs = new Map<string, 'boolean' | 'number'>();
  for (const reaction of playedReactions(reactions as readonly Reaction[]).reactions) {
    for (const { step } of walkSteps(reaction.do)) {
      if (step.do === 'set' || step.do === 'toggle' || step.do === 'pulse' || step.do === 'set-number') {
        for (const entity of commandedObjects(step)) inputs.set(`${entity}/${step.input}`, step.do === 'set-number' ? 'number' : 'boolean');
      }
    }
  }
  return inputs;
}

/** The objects a reaction names: in its triggers, its conditions and its actions. */
export function reactionEntities(reaction: Pick<Reaction, 'when' | 'if' | 'do'>): Set<string> {
  const entities = new Set<string>();
  for (const trigger of reaction.when) for (const entity of triggerObjects(trigger)) entities.add(entity);
  for (const { entity } of readNames(reaction)) if (entity) entities.add(entity);
  for (const { step } of walkSteps(reaction.do)) {
    if ('entity' in step) entities.add(step.entity);
    if (step.do === 'place-block' && step.at !== undefined) entities.add(step.at);
    if (step.do === 'courier') for (const named of [step.load, step.to]) if (named !== undefined) entities.add(named);
    for (const entity of commandedObjects(step)) entities.add(entity);
    if (step.do === 'call') for (const arg of step.with ?? []) if ('entity' in arg) entities.add(arg.entity);
  }
  return entities;
}

/** The memories a reaction names; `read`: only those it reads. */
export function reactionMemories(reaction: Pick<Reaction, 'when' | 'if' | 'do'>, read = false): Set<string> {
  const memories = new Set<string>();
  for (const trigger of reaction.when) if ('memory' in trigger) memories.add(trigger.memory);
  for (const { memory } of readNames(reaction)) if (memory) memories.add(memory);
  for (const { step } of walkSteps(reaction.do)) {
    if (!read && 'memory' in step) memories.add(step.memory);
    if (step.do === 'call') for (const arg of step.with ?? []) if ('memory' in arg) memories.add(arg.memory);
    // VALEURS-1: a message, or an AI, shows the memories its text names.
    if (step.do === 'say' || step.do === 'lose' || step.do === 'zia') for (const id of textMemories(step.text)) memories.add(id);
  }
  return memories;
}

/** VALEURS-1: the objects that show a memory (a sign with its value in the text, a counter tied to it). */
export const memoryDisplays = <E extends { readonly mechanism?: { readonly type: string } | undefined }>(entities: readonly E[], memory: string): E[] =>
  entities.filter(entity => shownMemories(entity).includes(memory));

// ---- Validation at the boundary -----------------------------------------------------------------

type SignalType = 'boolean' | 'number';
export interface ReactionRoom {
  readonly entities: readonly { readonly id: string; readonly label: string; readonly slime?: unknown; readonly companion?: unknown; readonly courier?: unknown; readonly mechanism?: { readonly type: string } | undefined }[];
  readonly links: readonly { readonly from: string; readonly to: string; readonly input: string }[];
  readonly reactions?: readonly Reaction[] | undefined;
  readonly memories?: readonly Memory[] | undefined;
  readonly animations?: { readonly clips: readonly { readonly id: string; readonly label: string; readonly loop?: unknown }[]; readonly cameras?: readonly { readonly id: string; readonly label: string }[]; readonly gestures?: readonly { readonly id: string; readonly label: string }[] | undefined } | undefined;
  readonly motions?: readonly Motion[] | undefined;
  readonly objectGroups?: readonly ObjectGroup[] | undefined;
  /** Programmable terminals (v41): what a terminal trigger or order may name. */
  readonly terminals?: readonly ReactionTerminal[] | undefined;
  /** ZIA's typical replies written by the author (Z-10). */
  readonly ziaReplies?: readonly ZiaReply[] | undefined;
  /** Lot DG-1: the dialogues an action may start. */
  readonly dialogues?: readonly { readonly id: string }[] | undefined;
  /** The robot modes the level allows (ADR 0255): what « Forme du robot » may lock or unlock. */
  readonly settings?: { readonly robotModes?: RobotModes | undefined } | undefined;
}
/** A terminal as Orchestrer sees it: its id and the ids of what it holds. */
export interface ReactionTerminal {
  readonly id: string;
  readonly label?: string;
  readonly commands: readonly { readonly id: string }[];
  readonly hints: readonly { readonly id: string }[];
  readonly dialogues: readonly { readonly id: string }[];
  readonly variables: readonly { readonly id: string }[];
}
/** The ids a terminal order may name in `target`, by operation. */
export function terminalTargets(terminal: ReactionTerminal, op: TerminalOp): readonly string[] | undefined {
  if (op === 'enable-command' || op === 'disable-command') return terminal.commands.map(item => item.id);
  if (op === 'unlock-hint') return terminal.hints.map(item => item.id);
  if (op === 'dialogue') return terminal.dialogues.map(item => item.id);
  if (op === 'set-var') return terminal.variables.map(item => item.id);
  return undefined;
}
/** What the room schema knows about mechanisms, given here (content/room.ts imports this module). */
export interface ReactionPorts {
  /** Type of the signal an entity gives the graph, if any. */
  signal(type: string): SignalType | undefined;
  inputs(type: string): Readonly<Record<string, SignalType>> | undefined;
  interactive(type: string): boolean;
  /** Pure logic blocks: reactions read them but never command them. */
  logic(type: string): boolean;
}

const memoryKind = (memory: Memory): SignalType => (memory.kind === 'flag' ? 'boolean' : 'number');

/**
 * Checks what the schema cannot: every object, input, memory, step name and animation named
 * exists and has the right kind of signal; an input is commanded either by a link or by
 * reactions, never both; lists are not nested too deep.
 */
export function validateReactions(room: ReactionRoom, ports: ReactionPorts, issue: (path: (string | number)[], message: string) => void) {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const memories = new Map((room.memories ?? []).map(memory => [memory.id, memory]));
  const clips = new Set((room.animations?.clips ?? []).map(clip => clip.id));
  const reactionIds = new Set<string>();
  const terminals = new Map((room.terminals ?? []).map(terminal => [terminal.id, terminal]));
  const motions = new Map((room.motions ?? []).map(motion => [motion.id, motion]));
  (room.motions ?? []).forEach((motion, index) => {
    if ((room.motions ?? []).findIndex(item => item.id === motion.id) !== index) issue(['motions', index, 'id'], 'Deux mouvements enregistrés portent le même identifiant.');
    if (new Set(motion.tracks.map(track => track.property)).size !== motion.tracks.length) issue(['motions', index, 'tracks'], 'Une propriété a une seule ligne de clés par mouvement.');
  });
  const groups = new Map((room.objectGroups ?? []).map(group => [group.id, group]));
  (room.objectGroups ?? []).forEach((group, index) => {
    if (groups.get(group.id) !== group) issue(['objectGroups', index, 'id'], 'Deux groupes d’objets portent le même identifiant.');
    if (new Set(group.members).size !== group.members.length) issue(['objectGroups', index, 'members'], `Le groupe « ${group.label} » compte deux fois le même objet.`);
    if (group.members.some(id => !entities.has(id))) issue(['objectGroups', index, 'members'], `Le groupe « ${group.label} » nomme un objet absent du niveau.`);
  });
  (room.memories ?? []).forEach((memory, index) => {
    const path = ['memories', index];
    if (entities.has(memory.id)) issue([...path, 'id'], 'Une mémoire ne porte pas le nom d’un objet du niveau.');
    if ((room.memories ?? []).findIndex(item => item.id === memory.id) !== index) issue([...path, 'id'], 'Deux mémoires portent le même identifiant.');
    if (memory.kind === 'counter' && memory.max <= memory.min) issue([...path, 'max'], 'Le maximum d’un compteur dépasse son minimum.');
    if (memory.kind === 'steps') {
      if (new Set(memory.values).size !== memory.values.length) issue([...path, 'values'], 'Deux étapes portent le même nom.');
      if (memory.initial !== undefined && !memory.values.includes(memory.initial)) issue([...path, 'initial'], 'L’étape de départ n’est pas dans la liste.');
    }
  });
  const signalOf = (entity: string) => {
    const type = entities.get(entity)?.mechanism?.type;
    return type ? ports.signal(type) : undefined;
  };
  const checkEntitySignal = (path: (string | number)[], entity: string, want: SignalType) => {
    if (!entities.has(entity)) return issue(path, 'Cette réaction nomme un objet absent du niveau.');
    const kind = signalOf(entity);
    if (!kind) return issue(path, `« ${entities.get(entity)!.label} » ne donne aucun signal.`);
    if (kind !== want) issue(path, want === 'number' ? `« ${entities.get(entity)!.label} » donne un oui/non, pas un nombre.` : `« ${entities.get(entity)!.label} » donne un nombre : comparez-le à une valeur.`);
  };
  const checkMemory = (path: (string | number)[], name: string, want?: SignalType | 'steps') => {
    const memory = memories.get(name);
    if (!memory) return issue(path, 'Cette réaction nomme une mémoire qui n’existe pas.');
    if (want === 'steps' ? memory.kind !== 'steps' : want !== undefined && memoryKind(memory) !== want) {
      issue(path, want === 'boolean' ? `« ${memory.label} » n’est pas un drapeau (oui/non).` : want === 'steps' ? `« ${memory.label} » n’a pas d’étapes.` : `« ${memory.label} » n’est pas un nombre.`);
    }
  };
  const checkStep = (path: (string | number)[], memory: string, step: string) => {
    const found = memories.get(memory);
    if (found?.kind === 'steps' && !found.values.includes(step)) issue(path, `« ${found.label} » n’a pas d’étape « ${step} ».`);
  };
  const checkClip = (path: (string | number)[], clip: string) => {
    if (!clips.has(clip)) issue(path, 'Cette réaction nomme une animation qui n’existe pas.');
  };
  /** A value read (lot ORCH-M): its object gives a signal, its memory exists. */
  const checkValue = (path: (string | number)[], value: Value) => {
    if (typeof value !== 'object') return;
    if ('memory' in value) checkMemory(path, value.memory);
    else if ('entity' in value) {
      if (!entities.has(value.entity)) issue(path, 'Cette réaction nomme un objet absent du niveau.');
      else if (!signalOf(value.entity)) issue(path, `« ${entities.get(value.entity)!.label} » ne donne aucun signal.`);
    } else if ('random' in value && value.random[0] > value.random[1]) issue(path, 'Au hasard : le premier nombre est le plus petit.');
  };
  /** The objects of a trigger or of a condition: each once, those of its group if it names one. */
  const checkList = (at: (string | number)[], ids: readonly string[], groupId: string | undefined, [names, misses]: readonly [string, string]) => {
    if (new Set(ids).size !== ids.length) issue([...at, 'also'], `${names} deux fois le même objet.`);
    const group = groupId === undefined ? undefined : groups.get(groupId);
    if (groupId !== undefined && !group) issue([...at, 'groupId'], `${names} un groupe d’objets supprimé.`);
    else if (group && group.members.join() !== ids.join()) issue([...at, 'groupId'], `${misses} les objets du groupe « ${group.label} ».`);
  };
  const checkCondition = (path: (string | number)[], condition: Condition) => {
    if (condition.mode === 'at-least' && (condition.count === undefined || condition.count > condition.terms.length)) issue([...path, 'count'], '« Au moins N » : N va de 1 au nombre de conditions.');
    condition.terms.forEach((term, index) => {
      const at = [...path, 'terms', index];
      if ('group' in term) checkCondition([...at, 'group'], term.group);
      else if ('a' in term) { checkValue([...at, 'a'], term.a); checkValue([...at, 'b'], term.b); }
      else if ('entity' in term) {
        const ids = termObjects(term);
        for (const id of ids) checkEntitySignal(at, id, 'is' in term ? 'boolean' : 'number');
        checkList(at, ids, term.groupId, ['Cette condition nomme', 'Cette condition ne lit pas']);
      }
      else if ('memory' in term) {
        checkMemory(at, term.memory, 'step' in term ? 'steps' : 'is' in term ? 'boolean' : 'number');
        if ('step' in term) checkStep(at, term.memory, term.step);
      } else if ('clip' in term) checkClip(at, term.clip);
      else if ('played' in term && term.played !== 'plays' && term.compare === 'at-least' && term.value <= 0) issue(at, 'Toujours vrai : comparez à 1 au moins.');
    });
  };
  const played = playedReactions(room.reactions ?? []);
  /** Whether `from` calls `to` and waits for it, directly or through other blocks. */
  const waitsFor = (from: string, to: string, seen = new Set<string>()): boolean => {
    if (from === to) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    const reaction = played.reactions.find(item => item.id === from);
    return [...walkSteps(reaction?.do ?? [])].some(({ step }) => step.do === 'call' && step.wait === true && waitsFor(step.reaction, to, seen));
  };
  const commanded = new Map<string, string>();
  const linked = new Set(room.links.map(link => `${link.to}/${link.input}`));
  const checkSteps = (path: (string | number)[], steps: readonly Step[], depth: number, owner: string) => {
    if (depth > REACTION_LIMITS.depth) issue(path, `${REACTION_LIMITS.depth} niveaux de « Répéter », de « Si » et de « Choisir » au plus.`);
    let together = 1;
    steps.forEach((step, index) => {
      together = index > 0 && step.start === 'with' ? together + 1 : 1;
      if (together === REACTION_LIMITS.threads + 1) issue([...path, index, 'start'], `${REACTION_LIMITS.threads} actions au plus partent ensemble.`);
    });
    steps.forEach((step, index) => {
      const at = [...path, index];
      switch (step.do) {
        case 'set': case 'toggle': case 'pulse': case 'set-number': {
          if (new Set(commandedObjects(step)).size !== 1 + (step.also?.length ?? 0)) issue([...at, 'also'], 'Cette action nomme deux fois le même objet.');
          if (step.groupId !== undefined) {
            const group = groups.get(step.groupId);
            if (!group) issue([...at, 'groupId'], 'Cette action commande un groupe d’objets qui n’existe pas.');
            else if (group.members.join() !== commandedObjects(step).join()) issue([...at, 'groupId'], `Cette action ne commande pas les objets du groupe « ${group.label} ».`);
          }
          if (step.do === 'set-number' && step.from !== undefined) checkValue([...at, 'from'], step.from);
          for (const id of commandedObjects(step)) {
            const entity = entities.get(id);
            if (!entity?.mechanism) { issue(at, 'Cette action vise un objet absent du niveau, ou qui ne se commande pas.'); continue; }
            const type = entity.mechanism.type;
            const want: SignalType = step.do === 'set-number' ? 'number' : 'boolean';
            const kind = ports.inputs(type)?.[step.input];
            if (ports.logic(type)) issue(at, `« ${entity.label} » est un bloc du câblage avancé : une réaction ne le commande pas.`);
            else if (!kind) issue(at, `« ${entity.label} » n’a pas d’entrée « ${step.input} ».`);
            else if (kind !== want) issue(at, kind === 'number' ? `« ${entity.label} » attend un nombre ici.` : `« ${entity.label} » attend un oui/non ici.`);
            const key = `${id}/${step.input}`;
            if (linked.has(key)) issue(at, `« ${entity.label} » suit déjà un fil du câblage : une entrée a un seul maître. Coupez le fil, ou commandez une mémoire que ce fil lit.`);
            commanded.set(key, owner);
          }
          break;
        }
        case 'wait': if (step.from !== undefined) checkValue([...at, 'from'], step.from); break;
        case 'calc':
          checkMemory(at, step.memory, 'number');
          if (memories.get(step.memory)?.kind === 'steps') issue(at, 'Un calcul s’écrit dans un compteur : une étape se choisit par son nom.');
          if ((step.op === undefined) !== (step.b === undefined)) issue(at, 'Un calcul a une opération et deux valeurs, ou une seule valeur.');
          for (const value of stepValues(step)) checkValue(at, value);
          break;
        case 'call':
          if (!played.reactions.some(item => item.id === step.reaction)) issue(at, 'Cette action lance une réaction qui n’existe pas.');
          else if (step.wait && waitsFor(step.reaction, owner)) issue(at, 'Cette réaction s’attendrait elle-même : elle ne finirait jamais. Lancez-la sans attendre sa fin.');
          for (const arg of step.with ?? []) {
            const block = room.reactions?.find(item => item.id === step.reaction);
            const param = block?.params?.find(item => item.id === arg.param);
            if (!param || paramKind(param) !== paramKind(arg)) issue([...at, 'with'], 'Cette action donne au bloc un paramètre qu’il ne demande pas.');
            else if ('entity' in arg && !entities.has(arg.entity)) issue([...at, 'with'], `Le paramètre « ${param.label} » nomme un objet absent du niveau.`);
            else if ('memory' in arg && 'memory' in param && memories.get(arg.memory)?.kind !== memories.get(param.memory)?.kind) issue([...at, 'with'], `Le paramètre « ${param.label} » attend une mémoire de la même sorte.`);
          }
          break;
        case 'wait-until': checkCondition([...at, 'until'], step.until); break;
        case 'wait-clip': case 'play': case 'stop': case 'pause': case 'resume': case 'rewind': checkClip(at, step.clip); break;
        case 'set-memory': {
          const memory = memories.get(step.memory);
          checkMemory(at, step.memory);
          if (!memory) break;
          const fits = memory.kind === 'flag' ? typeof step.value === 'boolean' : memory.kind === 'counter' ? typeof step.value === 'number' : typeof step.value === 'string' && memory.values.includes(step.value);
          if (!fits) issue(at, memory.kind === 'flag' ? `« ${memory.label} » prend oui ou non.` : memory.kind === 'counter' ? `« ${memory.label} » prend un nombre.` : `« ${memory.label} » n’a pas cette étape.`);
          break;
        }
        case 'add-memory': checkMemory(at, step.memory, 'number'); if (memories.get(step.memory)?.kind === 'steps') issue(at, 'Une étape se choisit par son nom (« Passer à l’étape »).'); break;
        case 'toggle-memory': checkMemory(at, step.memory, 'boolean'); break;
        case 'terminal': {
          const terminal = terminals.get(step.terminal);
          if (!terminal) { issue(at, 'Cette action vise un terminal programmable absent du niveau.'); break; }
          const targets = terminalTargets(terminal, step.op);
          if (targets && (step.target === undefined || !targets.includes(step.target))) issue(at, 'Cette action nomme un élément que ce terminal n’a pas.');
          if (['say', 'append', 'face', 'mode', 'image'].includes(step.op) && step.text === undefined) issue(at, 'Cette action attend un texte ou une valeur.');
          break;
        }
        case 'zia': if (step.say !== undefined && !ziaKnows(step.say, room.ziaReplies)) issue([...at, 'say'], 'ZIA ne connaît pas cette réplique type : elle a été retirée de la bibliothèque.'); break;
        case 'capability': if (step.op === 'teach' && !taughtCapabilities.includes(step.capability)) issue([...at, 'op'], 'Seul l’appareil photo a une explication à l’écran.'); break;
        case 'slime': if (!entities.get(step.entity)?.slime) issue([...at, 'entity'], 'Cette action commande un slime absent du niveau.'); break;
        case 'companion': if (!entities.get(step.entity)?.companion) issue([...at, 'entity'], 'Cette action commande un robot absent du niveau, ou qui ne réagit pas à R-01.'); break;
        case 'courier': {
          const robot = entities.get(step.entity) as Entity | undefined;
          if (!robot?.courier) { issue([...at, 'entity'], 'Cette action commande un robot mobile absent du niveau, ou qui ne suit ni ne porte (fiche du robot, « Suivre et porter »).'); break; }
          if (step.order !== 'carry') break;
          const load = step.load ?? robot.courier.load;
          if (load === undefined) { issue([...at, 'load'], 'Choisissez la caisse à porter.'); break; }
          const crate = entities.get(load) as Entity | undefined, refusal = crate ? carryRefusal(robot, crate) : 'La caisse de cette action est absente du niveau.';
          if (refusal) issue([...at, 'load'], refusal);
          if (step.to !== undefined && !entities.has(step.to)) issue([...at, 'to'], 'L’endroit où déposer la caisse est absent du niveau.');
          break;
        }
        case 'clerk':
          if (entities.get(step.entity)?.mechanism?.type !== 'clerk') issue([...at, 'entity'], 'Cette action commande un guichet absent du niveau.');
          else if (!step.gesture && !step.text) issue(at, 'Choisissez un geste ou un texte.');
          break;
        case 'z-pet':
          if (entities.get(step.entity)?.mechanism?.type !== 'z-pet') issue([...at, 'entity'], 'Cette action commande un Z-PET absent du niveau.');
          else if (!step.gesture && !step.order) issue(at, 'Choisissez un geste, ou de l’endormir ou de le réveiller.');
          break;
        case 'robot-mode':
          if (step.mode === 'compact') issue([...at, 'mode'], 'Le tank compact existe partout : il ne se verrouille pas.');
          else if (!allowedRobotModes(room.settings?.robotModes).includes(step.mode)) issue([...at, 'mode'], 'Cette forme n’est pas autorisée dans ce niveau (Robot, « Formes du robot »).');
          break;
        case 'place-block':
          if (entities.get(step.entity)?.mechanism?.type !== 'push-block') issue([...at, 'entity'], 'Cette action replace un bloc à pousser absent du niveau.');
          if (step.at !== undefined && !entities.has(step.at)) issue([...at, 'at'], 'Le repère de cette action est absent du niveau.');
          break;
        case 'dialogue': if (!(room.dialogues ?? []).some(item => item.id === step.dialogue)) issue([...at, 'dialogue'], 'Cette action lance un dialogue qui n’existe pas.'); break;
        case 'scores': if (step.board !== undefined && !entities.has(step.board)) issue([...at, 'board'], 'Cette action allume un tableau des scores absent du niveau.'); break;
        case 'stop-reaction': if (step.reaction !== undefined && !(room.reactions ?? []).some(item => item.id === step.reaction)) issue(at, 'Cette action arrête une réaction qui n’existe pas.'); break;
        case 'animate': case 'behave': case 'stop-motion': case 'motion':
          if (!entities.has(step.entity)) issue([...at, 'entity'], 'Ce mouvement vise un objet absent du niveau.');
          if (step.do === 'motion' && !motions.has(step.motion)) issue([...at, 'motion'], 'Ce mouvement enregistré n’existe plus.');
          if (step.do === 'animate' && new Set(step.tracks.map(track => track.property)).size !== step.tracks.length) issue([...at, 'tracks'], 'Une propriété a une seule ligne de clés par mouvement.');
          break;
        case 'shot':
          if ((step.of === undefined) === (step.camera === undefined)) issue(at, 'Un plan montre un objet, R-01, ou passe par une caméra posée : un seul des trois.');
          else if (step.of !== undefined && step.of !== 'robot' && !entities.has(step.of)) issue([...at, 'of'], 'Ce plan montre un objet absent du niveau.');
          else if (step.camera !== undefined && !(room.animations?.cameras ?? []).some(camera => camera.id === step.camera)) issue([...at, 'camera'], 'Cette caméra n’existe plus.');
          break;
        case 'robot':
          if (step.action.do === 'interact' && !entities.has(step.action.entity)) issue([...at, 'action', 'entity'], 'R-01 actionnerait un objet absent du niveau.');
          if (step.action.do === 'gesture' && !(room.animations?.gestures ?? []).some(gesture => gesture.id === (step.action as { gesture: string }).gesture)) issue([...at, 'action', 'gesture'], 'Ce geste de R-01 n’existe plus.');
          break;
        case 'repeat': if (step.until) checkCondition([...at, 'until'], step.until); checkSteps([...at, 'steps'], step.steps, depth + 1, owner); break;
        case 'choose':
          step.cases.forEach((item, index) => {
            if (step.by === 'first' && !item.if) issue([...at, 'cases', index], 'Chaque cas attend une condition.');
            else if (step.by === 'first') checkCondition([...at, 'cases', index, 'if'], item.if!);
            checkSteps([...at, 'cases', index, 'steps'], item.steps, depth + 1, owner);
          });
          if (step.else) checkSteps([...at, 'else'], step.else, depth + 1, owner);
          break;
        case 'if': checkCondition([...at, 'if'], step.if); checkSteps([...at, 'then'], step.then, depth + 1, owner); if (step.else) checkSteps([...at, 'else'], step.else, depth + 1, owner); break;
        default: break;
      }
    });
  };
  (room.reactions ?? []).forEach((reaction, index) => {
    const path = ['reactions', index];
    if (reactionIds.has(reaction.id)) issue([...path, 'id'], 'Deux réactions portent le même identifiant.');
    reactionIds.add(reaction.id);
    reaction.when.forEach((whole, at) => {
      const where = [...path, 'when', at];
      if ('entity' in whole) {
        checkList(where, triggerObjects(whole), whole.groupId, ['Ce déclencheur nomme', 'Ce déclencheur n’attend pas']);
      }
      for (const trigger of eachTrigger(whole)) switch (trigger.on) {
        case 'activated': {
          const type = entities.get(trigger.entity)?.mechanism?.type;
          if (!type || !ports.interactive(type)) issue(where, 'Seul un objet que le joueur actionne peut être « actionné ».');
          break;
        }
        case 'turns-on': case 'turns-off': case 'held': checkEntitySignal(where, trigger.entity, 'boolean'); break;
        case 'changes': case 'reaches': checkEntitySignal(where, trigger.entity, 'number'); break;
        case 'clip-starts': case 'clip-ends': checkClip(where, trigger.clip); break;
        case 'memory-changes': checkMemory(where, trigger.memory); break;
        case 'memory-reaches': checkMemory(where, trigger.memory, 'number'); break;
        case 'memory-step': checkMemory(where, trigger.memory, 'steps'); checkStep(where, trigger.memory, trigger.step); break;
        case 'terminal': if (!terminals.has(trigger.terminal)) issue(where, 'Ce déclencheur nomme un terminal programmable absent du niveau.'); break;
        case 'capsule': if (entities.get(trigger.entity)?.mechanism?.type !== 'capsule') issue(where, 'Ce déclencheur nomme une capsule absente du niveau.'); break;
        case 'clerk': if (entities.get(trigger.entity)?.mechanism?.type !== 'clerk') issue(where, 'Ce déclencheur nomme un guichet absent du niveau.'); break;
        case 'companion': if (!entities.get(trigger.entity)?.companion) issue(where, 'Ce déclencheur nomme un robot absent du niveau, ou qui ne réagit pas à R-01.'); break;
        case 'courier': if (!entities.get(trigger.entity)?.courier) issue(where, 'Ce déclencheur nomme un robot mobile absent du niveau, ou qui ne suit ni ne porte.'); break;
        case 'z-pet': if (entities.get(trigger.entity)?.mechanism?.type !== 'z-pet') issue(where, 'Ce déclencheur nomme un Z-PET absent du niveau.'); break;
        case 'becomes-true': checkCondition([...where, 'if'], trigger.if); break;
        case 'shot': if (!entities.get(trigger.entity)) issue(where, 'Ce déclencheur nomme un objet absent du niveau.'); break;
        case 'slime': if (!entities.get(trigger.entity)?.slime) issue(where, 'Ce déclencheur nomme un slime absent du niveau.'); break;
        default: break;
      }
    });
    if (reaction.if) checkCondition([...path, 'if'], reaction.if);
    checkSteps([...path, 'do'], reaction.do, 1, reaction.id);
    if (reaction.params) {
      if (reaction.when.length) issue([...path, 'params'], 'Seul un bloc, sans déclencheur, a des paramètres.');
      if (new Set(reaction.params.map(param => param.id)).size !== reaction.params.length) issue([...path, 'params'], 'Deux paramètres de ce bloc portent le même identifiant.');
      reaction.params.forEach((param, at) => {
        if ('entity' in param && !entities.has(param.entity)) issue([...path, 'params', at], `Le paramètre « ${param.label} » nomme un objet absent du niveau.`);
        if ('memory' in param) checkMemory([...path, 'params', at], param.memory);
      });
    }
    for (const name of numbersRead([reaction.if, reaction.when, reaction.do])) {
      if (!reaction.params?.some(param => param.id === name && paramKind(param) === 'value')) issue([...path, 'do'], 'Cette réaction lit un nombre que son bloc ne demande pas.');
    }
    const count = [...walkSteps(reaction.do)].length;
    if (count > REACTION_LIMITS.steps) issue([...path, 'do'], `Une réaction compte au plus ${REACTION_LIMITS.steps} actions, celles des « Répéter », « Si » et « Choisir » comprises.`);
  });
  // BLOCS-1: each copy is checked with what its call gave, and said where that call is.
  if (played.full) issue(['reactions'], `Un niveau appelle ses blocs de ${BLOCK_COPIES} façons différentes au plus.`);
  for (const { reaction, caller } of played.copies) {
    const path = ['reactions', caller, 'do'];
    if (reaction.if) checkCondition(path, reaction.if);
    checkSteps(path, reaction.do, 1, reaction.id);
  }
}
