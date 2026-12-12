import * as z from 'zod/mini';
import { comparisons, termSchema, type Comparison, type Term } from './reactions';
import { faceIds, type FaceId } from './console-faces';
import { gestureIds, type ExpressionId } from './gesture-ids';

/** What an author may ask of the face (v82, TF-2): an expression, or a gesture that ends on one. */
export const expressionIds = [...faceIds, ...gestureIds] as [ExpressionId, ...ExpressionId[]];
import { capabilityIds, type CapabilityId } from './level-settings';
import { animationCues } from './animation/schema';
import { artworkIds } from './surface-materials';
import { ziaDirections, ziaKnows, ziaMoods } from './zia';

/**
 * Programmable terminals (schema v41, node notes v42, camera and theme v43; docs/47, ADR 0088). A terminal program is attached to one
 * entity of the room — an AGI-R console (`ai-console`, the AI's face) or a terminal (`terminal`) —
 * and describes, as data only, what the terminal says and understands: dialogues, commands,
 * conditional answers, hints, reactions to the events of the room, its own variables, and how the
 * robot approaches it. No expression language, no code: closed lists, stable ids, validated here
 * at the boundary. The engine that plays it is `runtime/terminal-engine.ts`.
 *
 * What it shares with Automatiser (docs/45): the condition terms (`termSchema`, `termHolds`), the
 * room memories (state shared by every terminal and every reaction), the messages (custom signals,
 * the same names in both). A terminal never moves an object of the room: it sends a message or
 * writes a memory, and the reactions — responsible for the mechanics — act and confirm.
 *
 * Lab-only data (node positions in the graph, test scenarios) is kept apart and removed by
 * {@link gameTerminals} when a level is exported for the game.
 */

const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const int = (min: number, max: number) => z.int().check(z.gte(min), z.lte(max));
const text = (min: number, max: number) => z.string().check(z.minLength(min), z.maxLength(max));
const list = <T extends z.core.SomeType>(item: T, min: number, max: number) => z.array(item).check(z.minLength(min), z.maxLength(max));
const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
/** A word the player types (a command, an alias): letters, digits and a few signs, no space. */
const word = z.string().check(z.regex(/^[^\s]{1,24}$/));

export const TERMINAL_LIMITS = {
  terminals: 16, dialogues: 32, nodes: 96, choices: 8, commands: 48, aliases: 8, responses: 12, variants: 6,
  effects: 12, hints: 24, inbound: 24, variables: 24, depth: 3, terms: 8, queue: 16, scenarios: 32, scenarioSteps: 64,
  /** v45 (docs/49): threads of discussion and named logic blocks. */
  topics: 32, blocks: 24,
  /** Lines a terminal keeps for the next visit (the session's history; the UI shows at most 200). */
  history: 60,
  /** Effects and nodes one step of a terminal may run: a dialogue that never waits stops there. */
  perStep: 64,
  /** Calls of dialogues inside dialogues. */
  stack: 8,
} as const;

export const terminalModes = ['dialogue', 'command', 'hybrid', 'reading', 'auth', 'diagnostic', 'locked', 'off', 'event'] as const;
export type TerminalMode = (typeof terminalModes)[number];
export const terminalModeWords: Readonly<Record<TerminalMode, string>> = {
  dialogue: 'Dialogue', command: 'Commande', hybrid: 'Hybride', reading: 'Lecture', auth: 'Authentification',
  diagnostic: 'Diagnostic', locked: 'Verrouillé', off: 'Hors service', event: 'Événementiel',
};
/** Modes where the player types; modes where choices are offered. */
export const typingModes: readonly TerminalMode[] = ['command', 'hybrid', 'auth', 'diagnostic'];

export const speakers = ['terminal', 'system', 'error'] as const;
export type Speaker = (typeof speakers)[number];

// ---- Conditions ---------------------------------------------------------------------------------

/** What only a terminal knows: its variables, its counters, what the player did there. */
export const terminalCounters = ['visits', 'attempts', 'uses', 'commands', 'time', 'session'] as const;
export type TerminalCounter = (typeof terminalCounters)[number];
const terminalTermSchema = z.union([
  z.strictObject({ var: id, is: z.boolean() }),
  z.strictObject({ var: id, compare: z.enum(comparisons), value: num(-1e6, 1e6) }),
  z.strictObject({ var: id, equals: text(0, 80) }),
  /** Visits of the terminal, wrong attempts, uses of this command, commands typed, seconds in the level or in the session. */
  z.strictObject({ count: z.enum(terminalCounters), compare: z.enum(comparisons), value: num(0, 1e6) }),
  z.strictObject({ command: id, used: z.boolean() }),
  z.strictObject({ dialogue: id, seen: z.boolean() }),
  z.strictObject({ hint: id, shown: z.boolean() }),
  /** The robot carries this item (a floppy…). */
  z.strictObject({ carries: id }),
  /** This floppy is in the terminal's slot (an AGI-R console). */
  z.strictObject({ disk: id }),
  z.strictObject({ capability: z.enum(capabilityIds) }),
  z.strictObject({ mode: z.enum(terminalModes) }),
  /** The terminal received this message at least once. */
  z.strictObject({ received: id }),
  /** An argument of the command typed (0 is the first after the name): present, or equal to a word. */
  z.strictObject({ arg: int(0, 3), equals: z.optional(text(1, 40)) }),
  /** v45 (docs/49): the robot is in this zone (a presence detector of the room: zone, plate, camera…). */
  z.strictObject({ zone: id, is: z.boolean() }),
  /** v45: this step of the level's objectives is reached (or not yet). */
  z.strictObject({ objective: id, done: z.boolean() }),
  /** v45: this named block of the program is true (or false): a condition written once, used anywhere. */
  z.strictObject({ block: id, is: z.boolean() }),
  /** v45: this thread of discussion was already told (or not yet). */
  z.strictObject({ topic: id, told: z.boolean() }),
]);
export type TerminalTerm = Term | z.infer<typeof terminalTermSchema>;
export type TerminalCondition = TerminalTerm
  | { readonly all: readonly TerminalCondition[] }
  | { readonly any: readonly TerminalCondition[] }
  | { readonly not: TerminalCondition };

/** Groups ET / OU / NON, three levels deep at most (the schema is written out level by level). */
function conditionSchema(depth: number): z.ZodMiniType {
  const leaves = [...termSchema.def.options, ...terminalTermSchema.def.options] as const;
  if (depth <= 0) return z.union(leaves);
  const inner = conditionSchema(depth - 1);
  return z.union([
    ...leaves,
    z.strictObject({ all: list(inner, 1, TERMINAL_LIMITS.terms) }),
    z.strictObject({ any: list(inner, 1, TERMINAL_LIMITS.terms) }),
    z.strictObject({ not: inner }),
  ]);
}
const condition = conditionSchema(TERMINAL_LIMITS.depth) as unknown as z.ZodMiniType<TerminalCondition, unknown>;

/** Every leaf of a condition, in reading order. */
export function* conditionTerms(item: TerminalCondition | undefined): Generator<TerminalTerm> {
  if (!item) return;
  if ('all' in item) for (const part of item.all) yield* conditionTerms(part);
  else if ('any' in item) for (const part of item.any) yield* conditionTerms(part);
  else if ('not' in item) yield* conditionTerms(item.not);
  else yield item;
}

// ---- Effects ------------------------------------------------------------------------------------

/**
 * What a terminal may do: speak, change itself, write the shared state, send a message. Never a
 * command to an object of the room (docs/47 § 3: the terminal sends intentions).
 */
const effectSchema = z.discriminatedUnion('do', [
  /** A custom signal: received by the reactions « Quand « X » est envoyé » and the other terminals. */
  z.strictObject({ do: z.literal('send'), message: id }),
  z.strictObject({ do: z.literal('set-memory'), memory: id, value: z.union([z.boolean(), num(-9999, 9999), text(1, 30)]) }),
  z.strictObject({ do: z.literal('add-memory'), memory: id, value: num(-9999, 9999) }),
  z.strictObject({ do: z.literal('toggle-memory'), memory: id }),
  z.strictObject({ do: z.literal('set-var'), var: id, value: z.union([z.boolean(), num(-1e6, 1e6), text(0, 80)]) }),
  z.strictObject({ do: z.literal('add-var'), var: id, value: num(-1e6, 1e6) }),
  z.strictObject({ do: z.literal('face'), face: z.enum(expressionIds) }),
  z.strictObject({ do: z.literal('sound'), cue: z.enum(animationCues) }),
  /** Asks the animation engine to play or stop a clip (the engine represents, the terminal asks). */
  z.strictObject({ do: z.literal('play'), clip: id }),
  z.strictObject({ do: z.literal('stop'), clip: id }),
  z.strictObject({ do: z.literal('image'), image: z.nullable(z.enum(artworkIds)) }),
  z.strictObject({ do: z.literal('mode'), mode: z.enum(terminalModes) }),
  z.strictObject({ do: z.literal('enable-command'), command: id }),
  z.strictObject({ do: z.literal('disable-command'), command: id }),
  z.strictObject({ do: z.literal('unlock-hint'), hint: id }),
  /** Shows the next hint available (the lowest level not shown yet). */
  z.strictObject({ do: z.literal('hint') }),
  z.strictObject({ do: z.literal('goto'), dialogue: id, node: z.optional(id) }),
  z.strictObject({ do: z.literal('print'), text: text(1, 600), as: z._default(z.enum(speakers), 'system') }),
  /** A `terminal` entity's own yes/no output (the answer of the former terminals, for their links). */
  z.strictObject({ do: z.literal('output'), value: z.boolean() }),
  z.strictObject({ do: z.literal('power'), on: z.boolean() }),
  z.strictObject({ do: z.literal('lock') }),
  z.strictObject({ do: z.literal('unlock') }),
  /** The session starts again: history, dialogue and session variables cleared. */
  z.strictObject({ do: z.literal('reset') }),
  z.strictObject({ do: z.literal('close') }),
]);
export type TerminalEffect = z.infer<typeof effectSchema>;

// ---- Responses ----------------------------------------------------------------------------------

/**
 * How a response may be given again: `always` (permanent), `once` (then skipped), `cycle` (its
 * variants in turn), `evolve` (its variants in turn, then the last one), `random` (a variant drawn
 * without chance: a hash of the terminal and the use, the same in every replay).
 */
export const repeatModes = ['always', 'once', 'cycle', 'evolve', 'random'] as const;

const responseSchema = z.strictObject({
  id,
  if: z.optional(condition),
  /** Higher first; same priority: the order of the list (deterministic). */
  priority: z._default(int(0, 99), 0),
  repeat: z._default(z.enum(repeatModes), 'always'),
  /** The words said, or several variants of them. Empty: the response only acts. */
  text: z._default(list(text(1, 600), 0, TERMINAL_LIMITS.variants), []),
  as: z._default(z.enum(speakers), 'terminal'),
  face: z.optional(z.enum(expressionIds)),
  effects: z._default(list(effectSchema, 0, TERMINAL_LIMITS.effects), []),
  /** The dialogue (and node) that follows. */
  goto: z.optional(z.strictObject({ dialogue: id, node: z.optional(id) })),
  /**
   * A request waits for its confirmation: « En attente… » until `message` arrives (then `text`),
   * or `timeout` seconds pass (then `timeoutText`). A request is not its execution.
   */
  await: z.optional(z.strictObject({
    message: id, text: z.optional(text(1, 600)), face: z.optional(z.enum(expressionIds)),
    timeout: z.optional(num(0.1, 600)), timeoutText: z.optional(text(1, 600)),
  })),
  /** Seconds before it is said (the terminal thinks). */
  delay: z.optional(num(0, 30)),
});
export type TerminalResponse = z.infer<typeof responseSchema>;

// ---- Matching what the player types ---------------------------------------------------------------

export const matchModes = ['normalized', 'exact', 'keywords', 'pattern'] as const;
export type MatchMode = (typeof matchModes)[number];

/**
 * A pattern an author may give: at most 80 characters, compiled once, without back-references
 * nor nested quantifiers (the forms that make a regular expression slow). Matched against the
 * normalized text as a whole.
 */
export function patternProblem(pattern: string): string | undefined {
  if (pattern.length > 80) return 'Expression trop longue (80 caractères au plus).';
  if (/\\[1-9]|\\k</.test(pattern)) return 'Les références arrière sont refusées.';
  if (/\([^)]*[+*}][^)]*\)\s*[+*{]/.test(pattern)) return 'Les répétitions imbriquées sont refusées.';
  if (/\(\?<?[=!]/.test(pattern)) return 'Les assertions avant ou arrière sont refusées.';
  try {
    new RegExp(`^(?:${pattern})$`, 'u');
  } catch {
    return 'Expression invalide.';
  }
  return undefined;
}
const patternSchema = z.string().check(z.refine(value => patternProblem(value) === undefined, 'Expression refusée : courte, sans référence arrière ni répétition imbriquée.'));

const matcherSchema = z.strictObject({
  match: z._default(z.enum(matchModes), 'normalized'),
  /** Accepted answers (normalized, exact) or words that must all appear (keywords). */
  accept: z._default(list(text(1, 80), 0, 12), []),
  pattern: z.optional(patternSchema),
});
export type Matcher = z.infer<typeof matcherSchema>;

/** Which differences count when comparing what is typed: all false by default (forgiving). */
const matchingSchema = z.strictObject({
  case: z._default(z.boolean(), false),
  accents: z._default(z.boolean(), false),
  spaces: z._default(z.boolean(), false),
});
export type Matching = z.infer<typeof matchingSchema>;
export const DEFAULT_MATCHING: Matching = { case: false, accents: false, spaces: false };

// ---- Dialogues ----------------------------------------------------------------------------------

/** Position of a node in the graph of the Lab (editor data, removed for the game). */
const at = z.optional(z.tuple([num(-5000, 5000), num(-5000, 5000)]));
/** The author's note on a node, shown in the graph (editor data, v42, removed for the game). */
const note = z.optional(text(1, 300));
/** The node that follows; absent: the next one in the list (a sequence needs no arrow). */
const next = z.optional(id);

const choiceSchema = z.strictObject({
  id, label: text(1, 120), if: z.optional(condition), next,
  effects: z._default(list(effectSchema, 0, TERMINAL_LIMITS.effects), []),
  /** Offered once per game. */
  once: z.optional(z.literal(true)),
});

const nodeSchema = z.discriminatedUnion('type', [
  z.strictObject({ id, at, note, type: z.literal('message'), text: list(text(1, 600), 1, TERMINAL_LIMITS.variants), as: z._default(z.enum(speakers), 'terminal'), face: z.optional(z.enum(expressionIds)), repeat: z._default(z.enum(repeatModes), 'always'), next }),
  z.strictObject({ id, at, note, type: z.literal('choice'), text: z.optional(text(1, 600)), choices: list(choiceSchema, 1, TERMINAL_LIMITS.choices) }),
  /** Free text: accepted (`next`, effects) or not (`fail`, or asked again). */
  z.strictObject({
    id, at, note, type: z.literal('input'), text: z.optional(text(1, 600)), accept: matcherSchema, next,
    fail: z.optional(id), failText: z.optional(text(1, 600)), effects: z._default(list(effectSchema, 0, TERMINAL_LIMITS.effects), []),
  }),
  z.strictObject({ id, at, note, type: z.literal('condition'), if: condition, then: next, else: z.optional(id) }),
  z.strictObject({ id, at, note, type: z.literal('branch'), branches: list(z.strictObject({ if: condition, next: id }), 1, 8), else: z.optional(id) }),
  z.strictObject({ id, at, note, type: z.literal('action'), effects: list(effectSchema, 1, TERMINAL_LIMITS.effects), next }),
  z.strictObject({ id, at, note, type: z.literal('emit'), message: id, next }),
  z.strictObject({ id, at, note, type: z.literal('wait-signal'), message: id, text: z.optional(text(1, 600)), timeout: z.optional(num(0.1, 600)), next, timeoutNext: z.optional(id) }),
  z.strictObject({ id, at, note, type: z.literal('wait'), seconds: num(0.05, 600), next }),
  z.strictObject({ id, at, note, type: z.literal('hint'), next }),
  z.strictObject({ id, at, note, type: z.literal('animation'), face: z.optional(z.enum(expressionIds)), clip: z.optional(id), next }),
  z.strictObject({ id, at, note, type: z.literal('sound'), cue: z.enum(animationCues), next }),
  z.strictObject({ id, at, note, type: z.literal('set-var'), var: id, value: z.union([z.boolean(), num(-1e6, 1e6), text(0, 80)]), next }),
  z.strictObject({ id, at, note, type: z.literal('mode'), mode: z.enum(terminalModes), next }),
  z.strictObject({ id, at, note, type: z.literal('call'), dialogue: id, next }),
  /**
   * Z-10 (greg answer 483): « ZIA répond » — one of her typical replies (oui, non, énervée, boude,
   * direction, BIG Z… or one of the author's), a line of that meaning drawn in her mood; it may
   * change her mood, and a direction shows its big symbol.
   */
  z.strictObject({ id, at, note, type: z.literal('zia'), say: z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/)), direction: z.optional(z.enum(ziaDirections)), mood: z.optional(z.enum(ziaMoods)), next }),
  z.strictObject({ id, at, note, type: z.literal('return') }),
  z.strictObject({ id, at, note, type: z.literal('end') }),
]);
export type DialogueNode = z.infer<typeof nodeSchema>;
export type NodeType = DialogueNode['type'];
export const nodeTypes: readonly NodeType[] = [
  'message', 'choice', 'input', 'condition', 'branch', 'action', 'emit', 'wait-signal', 'wait', 'hint', 'animation', 'sound', 'set-var', 'mode', 'call', 'zia', 'return', 'end',
];

const dialogueSchema = z.strictObject({
  id, label: text(1, 80),
  /** A group of the library (« Accueil », « Énigme du sas »…), for the Lab's tree. */
  group: z.optional(text(1, 40)),
  nodes: list(nodeSchema, 1, TERMINAL_LIMITS.nodes),
});
export type Dialogue = z.infer<typeof dialogueSchema>;

/** The node after `index` when it names none: the next in the list, or the end of the dialogue. */
export function nextNode(dialogue: Dialogue, index: number): string | undefined {
  return dialogue.nodes[index + 1]?.id;
}

/** Where a node may go: every destination it names, or the next in the list when it names none. */
export function nodeExits(dialogue: Dialogue, index: number): string[] {
  const node = dialogue.nodes[index]!;
  const following = node.type === 'return' || node.type === 'end' ? undefined : nextNode(dialogue, index);
  const or = (target: string | undefined) => target ?? following;
  switch (node.type) {
    case 'choice': return node.choices.flatMap(choice => or(choice.next) ?? []);
    case 'input': return [or(node.next), node.fail ?? node.id].filter((item): item is string => item !== undefined);
    case 'condition': return [or(node.then), node.else ?? following].filter((item): item is string => item !== undefined);
    case 'branch': return [...node.branches.map(branch => branch.next), ...(node.else ?? following ? [node.else ?? following!] : [])];
    case 'wait-signal': return [or(node.next), ...(node.timeoutNext ? [node.timeoutNext] : [])].filter((item): item is string => item !== undefined);
    case 'return': case 'end': return [];
    default: return or(node.next) ? [or(node.next)!] : [];
  }
}

// ---- Commands -----------------------------------------------------------------------------------

/**
 * How a command shows in HELP: `visible` (listed, usable or locked as its conditions say) or
 * `hidden` (never listed: a secret found elsewhere — a poster, a floppy, another terminal).
 */
export const helpVisibility = ['visible', 'hidden'] as const;

const commandSchema = z.strictObject({
  id,
  /** What the player types (compared after normalization), and other words for it. */
  name: word,
  aliases: z._default(list(word, 0, TERMINAL_LIMITS.aliases), []),
  description: z.optional(text(1, 160)),
  /** Arguments after the name: how many (`min`–`max`) and, if listed, the only words accepted. */
  args: z.optional(z.strictObject({ min: z._default(int(0, 3), 0), max: z._default(int(0, 3), 1), values: z.optional(list(text(1, 40), 1, 16)), usage: z.optional(text(1, 80)) })),
  /** `keywords`: every word of `name` and `aliases` may appear anywhere; `pattern`: the whole line. */
  match: z._default(z.enum(matchModes), 'normalized'),
  pattern: z.optional(patternSchema),
  help: z._default(z.enum(helpVisibility), 'visible'),
  /** Exists only when true (otherwise it is unknown, even to HELP). */
  showIf: z.optional(condition),
  /** Usable only when true (otherwise HELP lists it as locked and `lockedText` answers). */
  enabledIf: z.optional(condition),
  /** Usable at the start (an order of Automatiser or an effect may change it). */
  enabled: z._default(z.boolean(), true),
  lockedText: z.optional(text(1, 300)),
  priority: z._default(int(0, 99), 0),
  /** Uses accepted per game; past them `exhaustedText` answers. */
  maxUses: z.optional(int(1, 999)),
  exhaustedText: z.optional(text(1, 300)),
  /** Errors of arguments: `usage` is said when absent. */
  argsText: z.optional(text(1, 300)),
  responses: z._default(list(responseSchema, 0, TERMINAL_LIMITS.responses), []),
  /** When no response applies (secours). */
  otherwise: z.optional(responseSchema),
});
export type TerminalCommand = z.infer<typeof commandSchema>;

/**
 * The command HELP: generated (`auto`), written (`custom`), generated after a text (`mixed`),
 * deliberately incomplete (`partial`: generated, then a corrupted sector), or absent (`off`).
 */
export const helpModes = ['auto', 'custom', 'mixed', 'partial', 'off'] as const;
const helpSchema = z.strictObject({
  mode: z._default(z.enum(helpModes), 'auto'),
  text: z.optional(text(1, 1200)),
  names: z._default(list(word, 1, 4), ['help', 'aide', '?']),
});

// ---- Hints --------------------------------------------------------------------------------------

export const hintLevels = ['Orientation', 'Localisation', 'Mécanisme', 'Méthode', 'Avancé', 'Solution'] as const;

const hintSchema = z.strictObject({
  id,
  /** The puzzle it helps with (free name, groups the list) and the objective step it follows. */
  puzzle: z.optional(text(1, 40)),
  objective: z.optional(id),
  /** 1 orientation … 6 complete solution. */
  level: z._default(int(1, 6), 1),
  text: text(1, 600),
  /** Available only when true. */
  if: z.optional(condition),
  /** No longer offered when true (the step is solved). */
  obsoleteIf: z.optional(condition),
  /** Seconds in the level before it is offered; wrong attempts before it is offered. */
  after: z.optional(num(0, 7200)),
  afterAttempts: z.optional(int(0, 99)),
  /** Offered only once unlocked (effect or order of Automatiser). */
  locked: z.optional(z.literal(true)),
  face: z.optional(z.enum(expressionIds)),
  image: z.optional(z.enum(artworkIds)),
});
export type TerminalHint = z.infer<typeof hintSchema>;

// ---- Reactions to the room (inbound) --------------------------------------------------------------

/**
 * What a terminal does with an event that arrives while the player is elsewhere or busy:
 * - `visual`: its face only; `sound`: a beep only; `silent`: only its effects (state);
 * - `store`: kept and said at the next connection; `notify`: kept, and a discreet notice to the player;
 * - `append`: said now if the session is open, kept otherwise; `interrupt`: the open dialogue is
 *   paused, this is said, then the dialogue resumes; `priority`: said and its `goto` dialogue
 *   replaces the open one;
 * - `ignore`: nothing at all when the terminal is off or locked (otherwise as `store`).
 */
export const inboundStrategies = ['visual', 'sound', 'silent', 'store', 'notify', 'append', 'interrupt', 'priority', 'ignore'] as const;
export type InboundStrategy = (typeof inboundStrategies)[number];

const inboundTrigger = z.discriminatedUnion('on', [
  z.strictObject({ on: z.literal('message'), message: id }),
  /** A yes/no signal of an object or a memory turns on, off, or any signal changes. */
  z.strictObject({ on: z.literal('turns-on'), entity: id }),
  z.strictObject({ on: z.literal('turns-off'), entity: id }),
  z.strictObject({ on: z.literal('changes'), entity: id }),
  z.strictObject({ on: z.literal('connected') }),
  /** The session is open and nothing was typed or chosen for `seconds`. */
  z.strictObject({ on: z.literal('idle'), seconds: num(1, 600) }),
]);
export type InboundTrigger = z.infer<typeof inboundTrigger>;

const inboundSchema = z.strictObject({
  id,
  label: z.optional(text(1, 80)),
  on: inboundTrigger,
  if: z.optional(condition),
  strategy: z._default(z.enum(inboundStrategies), 'store'),
  priority: z._default(int(0, 9), 0),
  /** A stored message expires after these seconds (never when absent). */
  expires: z.optional(num(0.1, 7200)),
  /** At least these seconds between two runs. */
  cooldown: z.optional(num(0, 7200)),
  /** The same reaction waiting already: not queued twice. */
  dedupe: z._default(z.boolean(), true),
  /** Stored: its condition is asked again when it is said (not only when it arrived). */
  reevaluate: z._default(z.boolean(), false),
  once: z.optional(z.literal(true)),
  response: responseSchema,
});
export type TerminalInbound = z.infer<typeof inboundSchema>;

// ---- Variables and approach ---------------------------------------------------------------------

/**
 * A terminal's own values. `session`: forgotten when the session closes; `terminal`: kept by the
 * terminal; `game`: shared by every terminal of the game that declares the same id (another room
 * included). The room's own shared values are the memories of Automatiser.
 */
export const variableScopes = ['session', 'terminal', 'game'] as const;
const variableSchema = z.strictObject({
  id, label: text(1, 60),
  kind: z.enum(['flag', 'number', 'text']),
  initial: z.optional(z.union([z.boolean(), num(-1e6, 1e6), text(0, 80)])),
  scope: z._default(z.enum(variableScopes), 'terminal'),
});
export type TerminalVariable = z.infer<typeof variableSchema>;
export type VariableValue = boolean | number | string;

export function variableStart(variable: TerminalVariable): VariableValue {
  const { kind, initial } = variable;
  if (kind === 'flag') return typeof initial === 'boolean' ? initial : false;
  if (kind === 'number') return typeof initial === 'number' ? initial : 0;
  return typeof initial === 'string' ? initial : '';
}

/** The camera of a session (v43, docs/47 § 13). */
export const terminalViews = ['shoulder', 'screen', 'manual'] as const;
export type TerminalViewMode = (typeof terminalViews)[number];
export const terminalViewWords: Record<TerminalViewMode, string> = { shoulder: 'Par-dessus l’épaule du robot', screen: 'Face à l’écran', manual: 'Réglée à la main' };
/**
 * Look of a session: green phosphor, amber, ice blue, white paper (v43), and a cartoon messenger
 * with a green or a brown header (v46, docs/50) — bubbles on a dotted background.
 */
export const terminalThemes = ['phosphor', 'amber', 'ice', 'paper', 'chat-green', 'chat-brown'] as const;
export type TerminalTheme = (typeof terminalThemes)[number];
export const terminalThemeWords: Record<TerminalTheme, string> = {
  phosphor: 'Phosphore vert', amber: 'Ambre', ice: 'Bleu glacier', paper: 'Papier (clair)',
  'chat-green': 'Messagerie (en-tête vert)', 'chat-brown': 'Messagerie (en-tête marron)',
};
/** The messenger themes: bubbles, the console's face in the header, quick replies. */
export const isChatTheme = (theme: TerminalTheme) => theme.startsWith('chat-');
/** The look of a terminal created from now on (an older one keeps its own). */
export const NEW_TERMINAL_THEME: TerminalTheme = 'chat-green';

/**
 * How the robot comes to the terminal (docs/47 § 4.1). Absent fields are worked out: the robot
 * stands `distance` in front of the side of the box it comes from, faces it, and the camera frames
 * the screen from just behind its head. `range`: farthest the player may activate it from.
 */
const approachSchema = z.strictObject({
  /** Where the robot stands (room x, z); absent: in front of the nearest side. */
  stand: z.optional(z.tuple([num(-100, 100), num(-100, 100)])),
  distance: z._default(num(0.3, 3), 0.6),
  range: z._default(num(0.5, 8), 3),
  camera: z._default(z.strictObject({
    /**
     * v43: `shoulder` — from behind and beside the robot, the whole screen and the robot in view;
     * `screen` — facing the screen, as large as it fits; both worked out from the screen and the
     * robot (docs/47 § 13). `manual`: `distance` and `height` below, as before v43.
     */
    view: z._default(z.enum(terminalViews), 'shoulder'),
    /** `manual` only: from the screen (the face of the box towards the robot), in metres. */
    distance: z._default(num(0.15, 3), 0.35),
    height: z._default(num(-0.5, 1), 0.1),
    fov: z._default(num(25, 80), 55),
    /** Part of the width the text takes: the terminal is drawn in the rest (0.55 to 0.65 in the spec). */
    text: z._default(num(0.3, 0.7), 0.6),
  }), { view: 'shoulder', distance: 0.35, height: 0.1, fov: 55, text: 0.6 }),
  /** Accessible only when true (otherwise `refusal` is said). */
  if: z.optional(condition),
  refusal: z.optional(text(1, 200)),
});
export type Approach = z.infer<typeof approachSchema>;

// ---- Threads of discussion and named blocks (v45, docs/49) ----------------------------------------

/**
 * When a thread is told: at the next connection where its condition holds (`connection`), or as
 * soon as its condition becomes true (`live`) — said at once when the player is there and nothing
 * else is being told, otherwise at the next free moment or connection.
 */
export const topicTriggers = ['connection', 'live'] as const;
export type TopicTrigger = (typeof topicTriggers)[number];

const topicSchema = z.strictObject({
  id,
  label: text(1, 80),
  /** A free name grouping the list (« Accueil », « Énigme du sas »…). */
  group: z.optional(text(1, 40)),
  when: z._default(z.enum(topicTriggers), 'connection'),
  /** What must be true: the trigger variables (first visit, zone, puzzle solved…), as blocks. */
  if: z.optional(condition),
  /** Higher first when several threads may be told; same priority, the first of the list. */
  priority: z._default(int(0, 99), 0),
  /** Told once in the game (the default), or each time its moment comes again. */
  once: z._default(z.boolean(), true),
  /** What is told: words, effects, and usually a conversation (`goto`). */
  response: responseSchema,
});
export type TerminalTopic = z.infer<typeof topicSchema>;

/** A condition with a name, written once and used by threads, responses, commands, hints… */
const blockSchema = z.strictObject({
  id,
  label: text(1, 60),
  note: z.optional(text(1, 200)),
  if: condition,
});
export type TerminalBlock = z.infer<typeof blockSchema>;

// ---- The program --------------------------------------------------------------------------------

const programSchema = z.strictObject({
  id,
  /** The entity it drives: an AGI-R console or a terminal. */
  entity: id,
  label: text(1, 80),
  /** The model it was made from (a note for the Lab: nothing is inherited at run time). */
  template: z.optional(id),
  mode: z._default(z.enum(terminalModes), 'hybrid'),
  /** Power at the start, for a `terminal` entity (an AGI-R console has its own switch). */
  power: z._default(z.boolean(), true),
  /** The prompt shown before what the player types. */
  prompt: z._default(text(1, 12), '>'),
  /** Text appears letter by letter (the player may skip it, and turn it off in the settings). */
  typing: z._default(z.boolean(), true),
  /** v43: colours of the session's text (docs/47 § 13). */
  theme: z._default(z.enum(terminalThemes), 'phosphor'),
  /** Said at each connection: the first response that applies (first visit, later visits…). */
  greeting: z._default(list(responseSchema, 0, TERMINAL_LIMITS.responses), []),
  /** The dialogue that starts at each connection (after the greeting), if any. */
  start: z.optional(id),
  /** v45 (docs/49): threads of discussion, each told when its condition says so. */
  topics: z._default(list(topicSchema, 0, TERMINAL_LIMITS.topics), []),
  /** v45: named conditions (« Énigme du sas résolue »), the bricks of the other conditions. */
  blocks: z._default(list(blockSchema, 0, TERMINAL_LIMITS.blocks), []),
  idleFace: z.optional(z.enum(expressionIds)),
  /**
   * v82 (TF-2, docs/71): what the face does at the program's events, when no response says
   * otherwise: an expression or a gesture (« Accueillir », « Au revoir »…).
   */
  faceReactions: z.optional(z.strictObject({
    connect: z.optional(z.enum(expressionIds)),
    disconnect: z.optional(z.enum(expressionIds)),
    unknown: z.optional(z.enum(expressionIds)),
    hint: z.optional(z.enum(expressionIds)),
    message: z.optional(z.enum(expressionIds)),
  })),
  /**
   * v82 (TF-2): gestures the face plays by itself at rest, drawn at random (the same draw for
   * the same world time: replays and the Lab see the same) about every `every` seconds.
   */
  spontaneous: z.optional(z.strictObject({
    gestures: list(z.enum(gestureIds), 1, 40),
    every: z._default(num(4, 600), 15),
  })),
  offText: z.optional(text(1, 200)),
  lockedText: z.optional(text(1, 200)),
  matching: z._default(matchingSchema, DEFAULT_MATCHING),
  help: z._default(helpSchema, { mode: 'auto', names: ['help', 'aide', '?'] }),
  /** What answers an unknown command (secours); a generic line when empty. */
  unknown: z._default(list(responseSchema, 0, 6), []),
  commands: z._default(list(commandSchema, 0, TERMINAL_LIMITS.commands), []),
  dialogues: z._default(list(dialogueSchema, 0, TERMINAL_LIMITS.dialogues), []),
  hints: z._default(list(hintSchema, 0, TERMINAL_LIMITS.hints), []),
  inbound: z._default(list(inboundSchema, 0, TERMINAL_LIMITS.inbound), []),
  variables: z._default(list(variableSchema, 0, TERMINAL_LIMITS.variables), []),
  approach: z.optional(approachSchema),
  /** Stored reactions waiting for the next connection, at most. */
  queue: z._default(int(1, TERMINAL_LIMITS.queue), 8),
});
export type TerminalProgram = z.infer<typeof programSchema>;
export const terminalsSchema = list(programSchema, 0, TERMINAL_LIMITS.terminals);
/** A program as an author writes it (defaults may be left out). */
export type TerminalProgramInput = z.input<typeof programSchema>;

// ---- Test scenarios (Lab data) --------------------------------------------------------------------

/**
 * A scenario replays a terminal without the 3D room (docs/47 § 16): a starting state, steps, and
 * what is expected after each. Lab data: removed by {@link gameTerminals}.
 */
const signalValue = z.union([z.boolean(), num(-1e6, 1e6)]);
const scenarioStepSchema = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('connect') }),
  z.strictObject({ do: z.literal('disconnect') }),
  z.strictObject({ do: z.literal('type'), text: text(0, 200) }),
  z.strictObject({ do: z.literal('choose'), choice: id }),
  z.strictObject({ do: z.literal('hint') }),
  /** A message arrives (sent by a reaction or another terminal). */
  z.strictObject({ do: z.literal('message'), message: id }),
  /** A signal of an object or a memory takes a value (a door opens, a sensor turns on). */
  z.strictObject({ do: z.literal('signal'), entity: id, value: signalValue }),
  z.strictObject({ do: z.literal('carry'), item: id, value: z.boolean() }),
  z.strictObject({ do: z.literal('wait'), seconds: num(0, 3600) }),
  // Expectations.
  z.strictObject({ do: z.literal('expect-text'), contains: text(1, 200), not: z.optional(z.literal(true)) }),
  z.strictObject({ do: z.literal('expect-sent'), message: id, not: z.optional(z.literal(true)) }),
  z.strictObject({ do: z.literal('expect-var'), var: id, value: z.union([z.boolean(), num(-1e6, 1e6), text(0, 80)]) }),
  z.strictObject({ do: z.literal('expect-memory'), memory: id, value: signalValue }),
  z.strictObject({ do: z.literal('expect-mode'), mode: z.enum(terminalModes) }),
  z.strictObject({ do: z.literal('expect-face'), face: z.enum(expressionIds) }),
  z.strictObject({ do: z.literal('expect-open'), value: z.boolean() }),
]);
export type ScenarioStep = z.infer<typeof scenarioStepSchema>;
const scenarioSchema = z.strictObject({
  id, label: text(1, 80), terminal: id,
  /** The starting state: signals and memories, items carried, capabilities, visits already made. */
  setup: z._default(z.strictObject({
    signals: z._default(z.record(id, signalValue), {}),
    carries: z._default(list(id, 0, 16), []),
    capabilities: z._default(list(z.enum(capabilityIds), 0, capabilityIds.length), []),
    visits: z._default(int(0, 999), 0),
  }), { signals: {}, carries: [], capabilities: [], visits: 0 }),
  steps: list(scenarioStepSchema, 1, TERMINAL_LIMITS.scenarioSteps),
});
export type TerminalScenario = z.infer<typeof scenarioSchema>;
export const terminalScenariosSchema = list(scenarioSchema, 0, TERMINAL_LIMITS.scenarios);

// ---- Validation at the boundary -----------------------------------------------------------------

export interface TerminalRoom {
  readonly entities: readonly { readonly id: string; readonly label: string; readonly mechanism?: { readonly type: string } | undefined }[];
  readonly memories?: readonly { readonly id: string; readonly kind: string; readonly values?: readonly string[] }[] | undefined;
  readonly animations?: { readonly clips: readonly { readonly id: string }[] } | undefined;
  readonly objectives?: { readonly steps: readonly { readonly id: string }[] } | undefined;
  readonly terminals?: readonly TerminalProgram[] | undefined;
  readonly terminalScenarios?: readonly TerminalScenario[] | undefined;
  /** Z-10: ZIA's typical replies written by the author. */
  readonly ziaReplies?: readonly { readonly id: string }[] | undefined;
}

/** Entities a program may drive. */
export const terminalEntityTypes = ['ai-console', 'terminal'] as const;
/** Detectors a « zone » term may name (docs/49): they say whether the robot is there. */
export const presenceTypes = ['zone', 'plate', 'weight-plate', 'facing-sensor', 'security-camera'] as const;

/** Every effect of a program, with where it is (for validation and the Lab's reading). */
export function* programEffects(program: TerminalProgram): Generator<{ effect: TerminalEffect; path: (string | number)[] }> {
  const ofResponse = function* (response: TerminalResponse | undefined, path: (string | number)[]) {
    if (!response) return;
    for (const [index, effect] of response.effects.entries()) yield { effect, path: [...path, 'effects', index] };
  };
  for (const [index, response] of program.greeting.entries()) yield* ofResponse(response, ['greeting', index]);
  for (const [index, response] of program.unknown.entries()) yield* ofResponse(response, ['unknown', index]);
  for (const [c, command] of program.commands.entries()) {
    for (const [index, response] of command.responses.entries()) yield* ofResponse(response, ['commands', c, 'responses', index]);
    yield* ofResponse(command.otherwise, ['commands', c, 'otherwise']);
  }
  for (const [index, inbound] of program.inbound.entries()) yield* ofResponse(inbound.response, ['inbound', index, 'response']);
  for (const [index, topic] of program.topics.entries()) yield* ofResponse(topic.response, ['topics', index, 'response']);
  for (const [d, dialogue] of program.dialogues.entries()) {
    for (const [n, node] of dialogue.nodes.entries()) {
      const path = ['dialogues', d, 'nodes', n];
      if (node.type === 'action' || node.type === 'input') for (const [index, effect] of node.effects.entries()) yield { effect, path: [...path, 'effects', index] };
      if (node.type === 'choice') {
        for (const [c, choice] of node.choices.entries()) for (const [index, effect] of choice.effects.entries()) yield { effect, path: [...path, 'choices', c, 'effects', index] };
      }
    }
  }
}

/** Every condition of a program, with where it is. */
export function* programConditions(program: TerminalProgram): Generator<{ condition: TerminalCondition; path: (string | number)[] }> {
  const of = function* (item: TerminalCondition | undefined, path: (string | number)[]) {
    if (item) yield { condition: item, path };
  };
  const ofResponses = function* (responses: readonly TerminalResponse[], path: (string | number)[]) {
    for (const [index, response] of responses.entries()) yield* of(response.if, [...path, index, 'if']);
  };
  yield* ofResponses(program.greeting, ['greeting']);
  yield* ofResponses(program.unknown, ['unknown']);
  for (const [c, command] of program.commands.entries()) {
    yield* of(command.showIf, ['commands', c, 'showIf']);
    yield* of(command.enabledIf, ['commands', c, 'enabledIf']);
    yield* ofResponses(command.responses, ['commands', c, 'responses']);
  }
  for (const [index, hint] of program.hints.entries()) {
    yield* of(hint.if, ['hints', index, 'if']);
    yield* of(hint.obsoleteIf, ['hints', index, 'obsoleteIf']);
  }
  for (const [index, inbound] of program.inbound.entries()) {
    yield* of(inbound.if, ['inbound', index, 'if']);
    yield* of(inbound.response.if, ['inbound', index, 'response', 'if']);
  }
  yield* of(program.approach?.if, ['approach', 'if']);
  for (const [index, topic] of program.topics.entries()) {
    yield* of(topic.if, ['topics', index, 'if']);
    yield* of(topic.response.if, ['topics', index, 'response', 'if']);
  }
  for (const [index, block] of program.blocks.entries()) yield* of(block.if, ['blocks', index, 'if']);
  for (const [d, dialogue] of program.dialogues.entries()) {
    for (const [n, node] of dialogue.nodes.entries()) {
      const path = ['dialogues', d, 'nodes', n];
      if (node.type === 'condition') yield* of(node.if, [...path, 'if']);
      if (node.type === 'branch') for (const [b, branch] of node.branches.entries()) yield* of(branch.if, [...path, 'branches', b, 'if']);
      if (node.type === 'choice') for (const [c, choice] of node.choices.entries()) yield* of(choice.if, [...path, 'choices', c, 'if']);
    }
  }
}

/** Every response of a program (greeting, commands, unknown, inbound), with where it is. */
export function* programResponses(program: TerminalProgram): Generator<{ response: TerminalResponse; path: (string | number)[] }> {
  for (const [index, response] of program.greeting.entries()) yield { response, path: ['greeting', index] };
  for (const [index, response] of program.unknown.entries()) yield { response, path: ['unknown', index] };
  for (const [c, command] of program.commands.entries()) {
    for (const [index, response] of command.responses.entries()) yield { response, path: ['commands', c, 'responses', index] };
    if (command.otherwise) yield { response: command.otherwise, path: ['commands', c, 'otherwise'] };
  }
  for (const [index, inbound] of program.inbound.entries()) yield { response: inbound.response, path: ['inbound', index, 'response'] };
  for (const [index, topic] of program.topics.entries()) yield { response: topic.response, path: ['topics', index, 'response'] };
}

/**
 * The leaves of a condition with the named blocks it uses opened (each block once: a cycle is the
 * validator's error, never an endless walk). What a thread really reads in the room.
 */
export function* expandedTerms(program: Pick<TerminalProgram, 'blocks'>, item: TerminalCondition | undefined, seen = new Set<string>()): Generator<TerminalTerm> {
  for (const term of conditionTerms(item)) {
    yield term;
    if ('block' in term && !seen.has(term.block)) {
      seen.add(term.block);
      yield* expandedTerms(program, program.blocks.find(block => block.id === term.block)?.if, seen);
    }
  }
}

/** The blocks a block uses, directly or through others, in a cycle with itself: the first found. */
export function blockCycle(program: Pick<TerminalProgram, 'blocks'>, start: string): string[] | undefined {
  const blocks = new Map(program.blocks.map(block => [block.id, block]));
  const walk = (id: string, path: string[]): string[] | undefined => {
    for (const term of conditionTerms(blocks.get(id)?.if)) {
      if (!('block' in term)) continue;
      if (term.block === start) return [...path, term.block];
      if (path.includes(term.block)) continue;
      const found = walk(term.block, [...path, term.block]);
      if (found) return found;
    }
    return undefined;
  };
  return walk(start, [start]);
}

/** What may follow a word the player typed, normalized as the terminal compares it. */
export function normalizeInput(value: string, matching: Matching = DEFAULT_MATCHING) {
  let result = value.normalize('NFC');
  if (!matching.accents) result = result.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
  if (!matching.case) result = result.toLowerCase();
  result = matching.spaces ? result : result.trim().replace(/\s+/g, ' ');
  return result;
}

/** The names a command answers to, normalized. */
export function commandNames(command: TerminalCommand, matching: Matching = DEFAULT_MATCHING) {
  return [command.name, ...command.aliases].map(name => normalizeInput(name, matching));
}

/**
 * Checks what the schema cannot: the entity driven exists and is a terminal, every id is unique
 * where it must be, every reference (dialogue, node, command, hint, variable, memory, clip, object,
 * objective) names something that exists. Blocking errors only: the Lab's linter adds warnings.
 */
export function validateTerminals(room: TerminalRoom, issue: (path: (string | number)[], message: string) => void) {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const memories = new Map((room.memories ?? []).map(memory => [memory.id, memory]));
  const clips = new Set((room.animations?.clips ?? []).map(clip => clip.id));
  const objectives = new Set((room.objectives?.steps ?? []).map(step => step.id));
  const programs = room.terminals ?? [];
  const driven = new Set<string>();
  const unique = (items: readonly { id: string }[], path: (string | number)[], what: string) => {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.id)) issue([...path, index, 'id'], `Deux ${what} portent le même identifiant « ${item.id} ».`);
      seen.add(item.id);
    });
  };
  unique(programs, ['terminals'], 'terminaux');
  programs.forEach((program, index) => {
    const base = ['terminals', index];
    const issueAt = (path: (string | number)[], message: string) => issue([...base, ...path], message);
    const entity = entities.get(program.entity);
    if (!entity) issueAt(['entity'], 'Ce terminal pilote un objet absent de la salle.');
    else if (!(terminalEntityTypes as readonly string[]).includes(entity.mechanism?.type ?? '')) issueAt(['entity'], `« ${entity.label} » n’est ni un terminal de ZIA ni un terminal.`);
    if (driven.has(program.entity)) issueAt(['entity'], 'Un objet est piloté par un seul programme de terminal.');
    driven.add(program.entity);
    unique(program.dialogues, [...base, 'dialogues'], 'dialogues');
    unique(program.commands, [...base, 'commands'], 'commandes');
    unique(program.hints, [...base, 'hints'], 'indices');
    unique(program.inbound, [...base, 'inbound'], 'réactions');
    unique(program.variables, [...base, 'variables'], 'variables');
    unique(program.topics, [...base, 'topics'], 'fils de discussion');
    unique(program.blocks, [...base, 'blocks'], 'blocs');
    const blocks = new Set(program.blocks.map(block => block.id));
    const topics = new Set(program.topics.map(topic => topic.id));
    program.blocks.forEach((block, at) => {
      const cycle = blockCycle(program, block.id);
      if (cycle) issueAt(['blocks', at, 'if'], `Le bloc « ${block.label} » se lit lui-même : ${cycle.join(' → ')}.`);
    });
    const dialogues = new Map(program.dialogues.map(dialogue => [dialogue.id, dialogue]));
    const commands = new Set(program.commands.map(command => command.id));
    const hints = new Set(program.hints.map(hint => hint.id));
    const variables = new Map(program.variables.map(variable => [variable.id, variable]));
    program.variables.forEach((variable, at) => {
      if (variable.initial === undefined) return;
      const fits = variable.kind === 'flag' ? typeof variable.initial === 'boolean' : variable.kind === 'number' ? typeof variable.initial === 'number' : typeof variable.initial === 'string';
      if (!fits) issueAt(['variables', at, 'initial'], `La valeur de départ de « ${variable.label} » n’est pas du bon type.`);
    });
    const checkGoto = (path: (string | number)[], dialogue: string, node?: string) => {
      const target = dialogues.get(dialogue);
      if (!target) return issueAt(path, `Le dialogue « ${dialogue} » n’existe pas.`);
      if (node !== undefined && !target.nodes.some(item => item.id === node)) issueAt(path, `Le dialogue « ${target.label} » n’a pas de nœud « ${node} ».`);
    };
    if (program.start !== undefined) checkGoto(['start'], program.start);
    for (const { effect, path } of programEffects(program)) {
      switch (effect.do) {
        case 'set-memory': case 'add-memory': case 'toggle-memory': {
          const memory = memories.get(effect.memory);
          if (!memory) issueAt(path, 'Cet effet nomme une mémoire qui n’existe pas.');
          else if (effect.do === 'toggle-memory' && memory.kind !== 'flag') issueAt(path, 'Seul un drapeau se bascule.');
          else if (effect.do === 'add-memory' && memory.kind === 'flag') issueAt(path, 'Un drapeau ne s’additionne pas.');
          else if (effect.do === 'set-memory') {
            const fits = memory.kind === 'flag' ? typeof effect.value === 'boolean' : memory.kind === 'counter' ? typeof effect.value === 'number' : typeof effect.value === 'string' && (memory.values ?? []).includes(effect.value);
            if (!fits) issueAt(path, 'Cette valeur ne convient pas à la mémoire.');
          }
          break;
        }
        case 'set-var': case 'add-var': {
          const variable = variables.get(effect.var);
          if (!variable) issueAt(path, 'Cet effet nomme une variable que ce terminal n’a pas.');
          else if (effect.do === 'add-var' && variable.kind !== 'number') issueAt(path, 'Seul un nombre s’additionne.');
          else if (effect.do === 'set-var' && (variable.kind === 'flag' ? typeof effect.value !== 'boolean' : variable.kind === 'number' ? typeof effect.value !== 'number' : typeof effect.value !== 'string')) issueAt(path, 'Cette valeur ne convient pas à la variable.');
          break;
        }
        case 'play': case 'stop': if (!clips.has(effect.clip)) issueAt(path, 'Cet effet nomme une animation qui n’existe pas.'); break;
        case 'enable-command': case 'disable-command': if (!commands.has(effect.command)) issueAt(path, 'Cet effet nomme une commande que ce terminal n’a pas.'); break;
        case 'unlock-hint': if (!hints.has(effect.hint)) issueAt(path, 'Cet effet nomme un indice que ce terminal n’a pas.'); break;
        case 'goto': checkGoto(path, effect.dialogue, effect.node); break;
        case 'output': if (entity && entity.mechanism?.type !== 'terminal') issueAt(path, 'Seul un terminal à réponse a une sortie oui/non propre.'); break;
        default: break;
      }
    }
    for (const { response, path } of programResponses(program)) if (response.goto) checkGoto([...path, 'goto'], response.goto.dialogue, response.goto.node);
    for (const { condition: item, path } of programConditions(program)) {
      for (const term of conditionTerms(item)) {
        if ('entity' in term && !entities.has(term.entity) && !memories.has(term.entity)) issueAt(path, `La condition nomme un objet absent : « ${term.entity} ».`);
        else if ('memory' in term && !memories.has(term.memory)) issueAt(path, `La condition nomme une mémoire absente : « ${term.memory} ».`);
        else if ('clip' in term && !clips.has(term.clip)) issueAt(path, `La condition nomme une animation absente : « ${term.clip} ».`);
        else if ('var' in term && !variables.has(term.var)) issueAt(path, `La condition nomme une variable absente : « ${term.var} ».`);
        else if ('command' in term && !commands.has(term.command)) issueAt(path, `La condition nomme une commande absente : « ${term.command} ».`);
        else if ('dialogue' in term && !dialogues.has(term.dialogue)) issueAt(path, `La condition nomme un dialogue absent : « ${term.dialogue} ».`);
        else if ('hint' in term && !hints.has(term.hint)) issueAt(path, `La condition nomme un indice absent : « ${term.hint} ».`);
        else if (('carries' in term && !entities.has(term.carries)) || ('disk' in term && !entities.has(term.disk))) issueAt(path, 'La condition nomme un objet absent de la salle.');
        else if ('zone' in term) {
          const zone = entities.get(term.zone);
          if (!zone) issueAt(path, `La condition nomme une zone absente : « ${term.zone} ».`);
          else if (!(presenceTypes as readonly string[]).includes(zone.mechanism?.type ?? '')) issueAt(path, `« ${zone.label} » ne détecte pas le robot (zone, plaque, caméra…).`);
        } else if ('objective' in term && !objectives.has(term.objective)) issueAt(path, `La condition nomme une étape d’objectif absente : « ${term.objective} ».`);
        else if ('block' in term && !blocks.has(term.block)) issueAt(path, `La condition nomme un bloc absent : « ${term.block} ».`);
        else if ('topic' in term && !topics.has(term.topic)) issueAt(path, `La condition nomme un fil absent : « ${term.topic} ».`);
      }
    }
    program.dialogues.forEach((dialogue, d) => {
      unique(dialogue.nodes, [...base, 'dialogues', d, 'nodes'], 'nœuds');
      const nodes = new Set(dialogue.nodes.map(node => node.id));
      dialogue.nodes.forEach((node, n) => {
        const path = ['dialogues', d, 'nodes', n];
        const target = (name: string | undefined, field: string) => {
          if (name !== undefined && !nodes.has(name)) issueAt([...path, field], `Le nœud « ${name} » n’existe pas dans « ${dialogue.label} ».`);
        };
        if ('next' in node) target(node.next, 'next');
        if (node.type === 'input') target(node.fail, 'fail');
        if (node.type === 'condition') { target(node.then, 'then'); target(node.else, 'else'); }
        if (node.type === 'branch') { node.branches.forEach(branch => target(branch.next, 'branches')); target(node.else, 'else'); }
        if (node.type === 'wait-signal') target(node.timeoutNext, 'timeoutNext');
        if (node.type === 'choice') {
          node.choices.forEach((choice, c) => target(choice.next, `choices.${c}`));
          unique(node.choices, [...base, ...path, 'choices'], 'choix');
        }
        if (node.type === 'call') checkGoto([...path, 'dialogue'], node.dialogue);
        if (node.type === 'zia' && !ziaKnows(node.say, room.ziaReplies)) issue([...path, 'say'], 'ZIA ne connaît pas cette réplique type : elle a été retirée de la bibliothèque.');
        if (node.type === 'set-var' && !variables.has(node.var)) issueAt([...path, 'var'], 'Ce nœud nomme une variable que ce terminal n’a pas.');
        if (node.type === 'animation' && node.clip !== undefined && !clips.has(node.clip)) issueAt([...path, 'clip'], 'Ce nœud nomme une animation qui n’existe pas.');
      });
    });
    program.hints.forEach((hint, at) => {
      if (hint.objective !== undefined && !objectives.has(hint.objective)) issueAt(['hints', at, 'objective'], 'Cet indice suit une étape d’objectif qui n’existe pas.');
    });
    program.inbound.forEach((inbound, at) => {
      if ('entity' in inbound.on && !entities.has(inbound.on.entity) && !memories.has(inbound.on.entity)) issueAt(['inbound', at, 'on'], 'Cette réaction écoute un objet ou une mémoire absents.');
    });
    program.commands.forEach((command, at) => {
      if (command.match === 'pattern' && command.pattern === undefined) issueAt(['commands', at, 'pattern'], 'Une commande « expression » attend son expression.');
      if (command.args && command.args.min > command.args.max) issueAt(['commands', at, 'args'], 'Le nombre minimal d’arguments dépasse le maximal.');
    });
  });
  (room.terminalScenarios ?? []).forEach((scenario, index) => {
    if (!programs.some(program => program.id === scenario.terminal)) issue(['terminalScenarios', index, 'terminal'], 'Ce scénario teste un terminal absent de la salle.');
  });
  unique(room.terminalScenarios ?? [], ['terminalScenarios'], 'scénarios');
}

/**
 * A level as the game needs it (docs/47 § 20): the programs without the Lab's data (node
 * positions and notes in the graph) and without the test scenarios. The answers stay in the data: a
 * browser game hides nothing from someone who reads its files.
 */
export function gameTerminals<R extends { terminals?: readonly TerminalProgram[] | undefined; terminalScenarios?: unknown }>(room: R): R {
  if (!room.terminals && room.terminalScenarios === undefined) return room;
  const { terminalScenarios: _scenarios, ...rest } = room;
  void _scenarios;
  if (!rest.terminals) return rest as R;
  return {
    ...rest,
    terminals: rest.terminals.map(program => ({
      ...program,
      dialogues: program.dialogues.map(dialogue => ({ ...dialogue, nodes: dialogue.nodes.map(node => { const copy = { ...node }; delete copy.at; delete copy.note; return copy as DialogueNode; }) })),
    })),
  } as unknown as R;
}

/** The program driving an entity, if any. */
export function programOf(room: { readonly terminals?: readonly TerminalProgram[] | undefined }, entity: string) {
  return room.terminals?.find(program => program.entity === entity);
}

export type { Comparison, FaceId, CapabilityId };
