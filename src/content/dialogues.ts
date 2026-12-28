import { z } from 'zod/mini';
import { aiCast, aiCastIds, type AiCastId } from './ai-cast';
import { artworkIds } from './surface-materials';
import { faceIds } from './console-faces';
import { ziaDirections, ziaMoods } from './zia';
import { conditionSchema } from './reactions';
import { type KeywordMatch } from './zia-keywords';

/**
 * Dialogues of the level's AIs (lot DG-1, docs/98, greg 2026-12-17): the logic of ZIA and the
 * other AIs as a graph of nodes — a start, messages on a channel (phone, notification, speaker),
 * questions (choices or typed words), waits, moods, faces, an end. No trigger here: Orchestrer
 * starts a dialogue (`{ do: 'dialogue', dialogue }`), and the outputs of the nodes send the level's
 * messages it listens to (`send`). Optional field of the level, no schema bump.
 */
export const DIALOGUE_LIMITS = { dialogues: 32, nodes: 64, choices: 4, outs: 6, words: 12, word: 40, wait: 120, cases: 6, turns: 99, also: 5, nudges: 5 } as const;

const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/));
const message = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,62}$/));
const line = z.string().check(z.minLength(1), z.maxLength(200));
const label = z.string().check(z.minLength(1), z.maxLength(40));
/** How far from the origin a node may be drawn, on each axis. */
export const DIALOGUE_EDGE = 5000;
const along = z.number().check(z.gte(-DIALOGUE_EDGE), z.lte(DIALOGUE_EDGE));
const at = z.optional(z.tuple([along, along]));
/** ZN-1 (docs/166): how an output that may lead to several nodes picks one (absent: at random). */
export const DIALOGUE_VARY = { random: 'au hasard', order: 'chacune son tour (la dernière reste)' } as const;
/**
 * Where an output leads: the next node, and/or a message sent to the level's logic. ZN-1: `also`
 * names other nodes it may lead to instead of `next` (the possible answers), one is picked.
 */
const exit = {
  next: z.optional(id), send: z.optional(message),
  also: z.optional(z.array(id).check(z.minLength(1), z.maxLength(DIALOGUE_LIMITS.also))),
  vary: z.optional(z.enum(['random', 'order'])),
};
/** An output, as every reader of the graph sees it. */
export interface DialogueExit {
  readonly next?: string | undefined;
  readonly send?: string | undefined;
  readonly also?: readonly string[] | undefined;
  readonly vary?: 'random' | 'order' | undefined;
}
/** Every node an output may lead to. */
export const exitTargets = (out: DialogueExit): string[] => [...(out.next ? [out.next] : []), ...(out.also ?? [])];

/** ZN-1: how the words of a group are looked for (the same ways as « Quand le joueur écrit »). */
export const DIALOGUE_MATCHES = ['any', 'all', 'order', 'code'] as const satisfies readonly KeywordMatch[];

/** ZN-1: a loop turns a number of times, while a condition holds (read before), or once then while it holds. */
export const DIALOGUE_LOOPS = { times: 'un nombre de fois', while: 'tant que (vérifié avant)', do: 'une fois, puis tant que' } as const;

/** The three channels of greg: an exchange, a message without answer, a floating bubble. */
export const DIALOGUE_CHANNELS = {
  phone: 'Téléphone',
  notify: 'Notification',
  speaker: 'Haut-parleur',
} as const;
export type DialogueChannel = keyof typeof DIALOGUE_CHANNELS;
const channels = Object.keys(DIALOGUE_CHANNELS) as [DialogueChannel, ...DialogueChannel[]];

/** What the AI does while a wait runs (her face). */
export const DIALOGUE_WAIT_LOOKS = { none: 'rien', thinking: 'réfléchit', scanning: 'cherche', loading: 'charge' } as const;
const waitLooks = Object.keys(DIALOGUE_WAIT_LOOKS) as [keyof typeof DIALOGUE_WAIT_LOOKS, ...(keyof typeof DIALOGUE_WAIT_LOOKS)[]];

const who = z.optional(z.enum(aiCastIds));
/** REPLIQUES-3 (docs/192): while a question has no answer, she writes again after `after` seconds, `times` times at most. */
const nudge = z.optional(z.strictObject({
  after: z.number().check(z.gte(5), z.lte(DIALOGUE_LIMITS.wait)), times: z.int().check(z.gte(1), z.lte(DIALOGUE_LIMITS.nudges)),
  /** Absent: her typical reply « relancer le joueur ». */
  text: z.optional(line),
}));
export type DialogueNudge = NonNullable<z.infer<typeof nudge>>;
const nodeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('start'), id, at, ...exit }),
  z.strictObject({
    kind: z.literal('say'), id, at, ...exit, who, channel: z._default(z.enum(channels), 'notify'),
    text: z.optional(line), say: z.optional(id), mood: z.optional(z.enum(ziaMoods)), image: z.optional(z.enum(artworkIds)), direction: z.optional(z.enum(ziaDirections)),
  }),
  z.strictObject({
    kind: z.literal('choice'), id, at, who, text: line, nudge,
    choices: z.array(z.strictObject({ label, ...exit })).check(z.minLength(1), z.maxLength(DIALOGUE_LIMITS.choices)),
  }),
  z.strictObject({
    kind: z.literal('typed'), id, at, who,
    /** Her question; absent, she only listens to what the player writes. */
    text: z.optional(line), nudge,
    outs: z.array(z.strictObject({
      label, words: z.array(z.string().check(z.minLength(1), z.maxLength(DIALOGUE_LIMITS.word))).check(z.maxLength(DIALOGUE_LIMITS.words)),
      families: z.optional(z.array(id).check(z.minLength(1), z.maxLength(4))),
      match: z.optional(z.enum(DIALOGUE_MATCHES)), ...exit,
    })).check(z.maxLength(DIALOGUE_LIMITS.outs)),
    /** When nothing fits: « autre chose ». */
    other: z.optional(z.strictObject(exit)),
    /** docs/192: instead of « autre chose », she answers from her words of the level (`ziaKeywords`) and keeps waiting. */
    chat: z.optional(z.literal(true)),
  }),
  z.strictObject({ kind: z.literal('wait'), id, at, ...exit, seconds: z.number().check(z.gte(0.1), z.lte(DIALOGUE_LIMITS.wait)), look: z._default(z.enum(waitLooks), 'none'), who }),
  z.strictObject({ kind: z.literal('mood'), id, at, ...exit, who, mood: z.optional(z.enum(ziaMoods)), affection: z.optional(z.int().check(z.gte(-100), z.lte(100))) }),
  z.strictObject({ kind: z.literal('face'), id, at, ...exit, who, face: z.enum(faceIds), seconds: z._default(z.number().check(z.gte(0.2), z.lte(30)), 2) }),
  /** Lot DG-4a (greg's answer 945): reads the level's logic (memories, ZIA, the player's plays…). */
  z.strictObject({ kind: z.literal('if'), id, at, if: conditionSchema, then: z.optional(z.strictObject(exit)), else: z.optional(z.strictObject(exit)) }),
  /** ZN-1 (docs/166): if / else if / else: the first case that holds. */
  z.strictObject({
    kind: z.literal('cases'), id, at,
    cases: z.array(z.strictObject({ label: z.optional(label), if: conditionSchema, ...exit })).check(z.minLength(1), z.maxLength(DIALOGUE_LIMITS.cases)),
    else: z.optional(z.strictObject(exit)),
  }),
  /** ZN-1: do / while, at most `times` turns: `body` is one turn, that leads back here; `done` goes on. */
  z.strictObject({
    kind: z.literal('loop'), id, at, mode: z.enum(['times', 'while', 'do']), times: z.int().check(z.gte(1), z.lte(DIALOGUE_LIMITS.turns)),
    if: z.optional(conditionSchema), body: z.optional(z.strictObject(exit)), done: z.optional(z.strictObject(exit)),
  }).check(z.refine(node => node.mode === 'times' || node.if !== undefined, 'Une boucle « tant que » a besoin d’une condition.')),
  /** ZN-1 (greg 2026-12-23): by the quality of the AIs' network where R-01 stands. */
  z.strictObject({ kind: z.literal('net'), id, at, good: z.optional(z.strictObject(exit)), weak: z.optional(z.strictObject(exit)), none: z.optional(z.strictObject(exit)) }),
  z.strictObject({ kind: z.literal('end'), id, at, send: z.optional(message) }),
]);

export type DialogueNode = z.infer<typeof nodeSchema>;

export const dialogueSchema = z.strictObject({
  id, label,
  /** The AI that speaks by default (absent: ZIA); a node may change it. */
  who,
  nodes: z.array(nodeSchema).check(z.minLength(1), z.maxLength(DIALOGUE_LIMITS.nodes), z.refine((nodes: readonly DialogueNode[]) => {
    const ids = new Set(nodes.map(node => node.id));
    return ids.size === nodes.length && nodes.filter(node => node.kind === 'start').length === 1
      && nodeExits(nodes).every(item => exitTargets(item).every(next => ids.has(next)));
  }, 'Un dialogue a un seul départ, des nœuds aux noms uniques, et ses sorties mènent à des nœuds qui existent.')),
});
export const dialoguesSchema = z.array(dialogueSchema).check(z.maxLength(DIALOGUE_LIMITS.dialogues), z.refine(items => new Set(items.map(item => item.id)).size === items.length, 'Dialogue en double.'));

export type Dialogue = z.infer<typeof dialogueSchema>;
export type DialogueNodeKind = DialogueNode['kind'];

/** Names of the nodes in the Lab. */
export const DIALOGUE_NODE_WORDS: Readonly<Record<DialogueNodeKind, string>> = {
  start: 'Départ', say: 'Message', choice: 'Question à choix', typed: 'Mots reconnus',
  wait: 'Attente', mood: 'Humeur', face: 'Animation', if: 'Si / sinon',
  cases: 'Cas (si, sinon si, sinon)', loop: 'Boucle', net: 'Selon le réseau', end: 'Fin',
};

/** One output of a node, as the editor draws it: its key, its label, where it leads. */
export interface NodeOut extends DialogueExit {
  readonly key: string;
  readonly label: string;
}

/** The outputs of one node: « suite », one per choice, one per group of words and « autre chose »… */
export function nodeOuts(node: DialogueNode): NodeOut[] {
  const out = (key: string, label: string, exit: DialogueExit | undefined): NodeOut =>
    ({ key, label, next: exit?.next, send: exit?.send, ...(exit?.also ? { also: exit.also } : {}), ...(exit?.vary ? { vary: exit.vary } : {}) });
  switch (node.kind) {
    case 'choice': return node.choices.map((choice, at) => out(`choice.${at}`, choice.label, choice));
    case 'typed': return [...node.outs.map((item, at) => out(`out.${at}`, item.label, item)), ...(node.chat ? [] : [out('other', 'autre chose', node.other)])];
    case 'if': return [out('then', 'oui', node.then), out('else', 'non', node.else)];
    case 'cases': return [...node.cases.map((item, at) => out(`case.${at}`, item.label ?? (at ? 'sinon si' : 'si'), item)), out('else', 'sinon', node.else)];
    case 'loop': return [out('body', 'à chaque tour', node.body), out('done', 'ensuite', node.done)];
    case 'net': return [out('good', 'bon réseau', node.good), out('weak', 'réseau faible', node.weak), out('none', 'hors réseau', node.none)];
    case 'end': return [];
    default: return [out('next', 'suite', node)];
  }
}

/** Every output of the nodes, with its label (the choice, the words, « suite »). */
export const nodeExits = (nodes: readonly DialogueNode[]): (DialogueExit & { node: string; label: string })[] => nodes.flatMap((node): (DialogueExit & { node: string; label: string })[] =>
  node.kind === 'end' ? [{ node: node.id, label: 'fin', send: node.send }] : nodeOuts(node).map(item => ({ ...item, node: node.id })));

/** The AI that speaks at a node: its own, else the dialogue's, else ZIA. */
export const speakerOf = (dialogue: Pick<Dialogue, 'who'>, node: { readonly who?: AiCastId | undefined }): AiCastId => node.who ?? dialogue.who ?? 'zia';

/**
 * For Orchestrer (docs/97, contract with its thread): each dialogue, its name, its AI and the
 * level's messages its outputs send, with the label of the output.
 */
export function dialogueLinks(room: { readonly dialogues?: readonly Dialogue[] | undefined }) {
  return (room.dialogues ?? []).map(dialogue => ({
    id: dialogue.id, name: dialogue.label, ...(dialogue.who ? { who: dialogue.who, whoName: aiCast[dialogue.who].name } : {}),
    sends: nodeExits(dialogue.nodes).filter(item => item.send).map(item => ({ message: item.send!, from: item.label })),
  }));
}
