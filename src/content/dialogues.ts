import { z } from 'zod/mini';
import { aiCast, aiCastIds, type AiCastId } from './ai-cast';
import { artworkIds } from './surface-materials';
import { faceIds } from './console-faces';
import { ziaDirections, ziaMoods } from './zia';
import { conditionSchema } from './reactions';

/**
 * Dialogues of the level's AIs (lot DG-1, docs/98, greg 2026-12-17): the logic of ZIA and the
 * other AIs as a graph of nodes — a start, messages on a channel (phone, notification, speaker),
 * questions (choices or typed words), waits, moods, faces, an end. No trigger here: Automatiser
 * starts a dialogue (`{ do: 'dialogue', dialogue }`), and the outputs of the nodes send the level's
 * messages it listens to (`send`). Optional field of the level, no schema bump.
 */
export const DIALOGUE_LIMITS = { dialogues: 32, nodes: 64, choices: 4, outs: 6, words: 12, word: 40, wait: 120 } as const;

const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/));
const message = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,62}$/));
const line = z.string().check(z.minLength(1), z.maxLength(200));
const label = z.string().check(z.minLength(1), z.maxLength(40));
const at = z.optional(z.tuple([z.number().check(z.gte(-5000), z.lte(5000)), z.number().check(z.gte(-5000), z.lte(5000))]));
/** Where an output leads: the next node, and/or a message sent to the level's logic. */
const exit = { next: z.optional(id), send: z.optional(message) };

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
const nodeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('start'), id, at, ...exit }),
  z.strictObject({
    kind: z.literal('say'), id, at, ...exit, who, channel: z._default(z.enum(channels), 'notify'),
    text: z.optional(line), say: z.optional(id), mood: z.optional(z.enum(ziaMoods)), image: z.optional(z.enum(artworkIds)), direction: z.optional(z.enum(ziaDirections)),
  }),
  z.strictObject({
    kind: z.literal('choice'), id, at, who, text: line,
    choices: z.array(z.strictObject({ label, ...exit })).check(z.minLength(1), z.maxLength(DIALOGUE_LIMITS.choices)),
  }),
  z.strictObject({
    kind: z.literal('typed'), id, at, who, text: line,
    outs: z.array(z.strictObject({
      label, words: z.array(z.string().check(z.minLength(1), z.maxLength(DIALOGUE_LIMITS.word))).check(z.maxLength(DIALOGUE_LIMITS.words)),
      families: z.optional(z.array(id).check(z.minLength(1), z.maxLength(4))), ...exit,
    })).check(z.maxLength(DIALOGUE_LIMITS.outs)),
    /** When nothing fits: « autre chose ». */
    other: z.optional(z.strictObject(exit)),
  }),
  z.strictObject({ kind: z.literal('wait'), id, at, ...exit, seconds: z.number().check(z.gte(0.1), z.lte(DIALOGUE_LIMITS.wait)), look: z._default(z.enum(waitLooks), 'none'), who }),
  z.strictObject({ kind: z.literal('mood'), id, at, ...exit, who, mood: z.optional(z.enum(ziaMoods)), affection: z.optional(z.int().check(z.gte(-100), z.lte(100))) }),
  z.strictObject({ kind: z.literal('face'), id, at, ...exit, who, face: z.enum(faceIds), seconds: z._default(z.number().check(z.gte(0.2), z.lte(30)), 2) }),
  /** Lot DG-4a (greg's answer 945): reads the level's logic (memories, ZIA, the player's plays…). */
  z.strictObject({ kind: z.literal('if'), id, at, if: conditionSchema, then: z.optional(z.strictObject(exit)), else: z.optional(z.strictObject(exit)) }),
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
      && nodeExits(nodes).every(item => !item.next || ids.has(item.next));
  }, 'Un dialogue a un seul départ, des nœuds aux noms uniques, et ses sorties mènent à des nœuds qui existent.')),
});
export const dialoguesSchema = z.array(dialogueSchema).check(z.maxLength(DIALOGUE_LIMITS.dialogues), z.refine(items => new Set(items.map(item => item.id)).size === items.length, 'Dialogue en double.'));

export type Dialogue = z.infer<typeof dialogueSchema>;
export type DialogueNodeKind = DialogueNode['kind'];

/** Names of the nodes in the Lab. */
export const DIALOGUE_NODE_WORDS: Readonly<Record<DialogueNodeKind, string>> = {
  start: 'Départ', say: 'Message', choice: 'Question à choix', typed: 'Question texte',
  wait: 'Attente', mood: 'Humeur', face: 'Animation', if: 'Condition', end: 'Fin',
};

/** Every output of the nodes, with its label (the choice, the words, « suite »). */
export function nodeExits(nodes: readonly DialogueNode[]) {
  const exits: { node: string; label: string; next?: string | undefined; send?: string | undefined }[] = [];
  for (const node of nodes) {
    if (node.kind === 'choice') for (const choice of node.choices) exits.push({ node: node.id, label: choice.label, next: choice.next, send: choice.send });
    else if (node.kind === 'typed') {
      for (const out of node.outs) exits.push({ node: node.id, label: out.label, next: out.next, send: out.send });
      exits.push({ node: node.id, label: 'autre chose', next: node.other?.next, send: node.other?.send });
    } else if (node.kind === 'if') {
      exits.push({ node: node.id, label: 'oui', next: node.then?.next, send: node.then?.send });
      exits.push({ node: node.id, label: 'non', next: node.else?.next, send: node.else?.send });
    } else if (node.kind === 'end') exits.push({ node: node.id, label: 'fin', send: node.send });
    else exits.push({ node: node.id, label: 'suite', next: node.next, send: node.send });
  }
  return exits;
}

/** The AI that speaks at a node: its own, else the dialogue's, else ZIA. */
export const speakerOf = (dialogue: Pick<Dialogue, 'who'>, node: { readonly who?: AiCastId | undefined }): AiCastId => node.who ?? dialogue.who ?? 'zia';

/**
 * For Automatiser (docs/97, contract with its thread): each dialogue, its name, its AI and the
 * level's messages its outputs send, with the label of the output.
 */
export function dialogueLinks(room: { readonly dialogues?: readonly Dialogue[] | undefined }) {
  return (room.dialogues ?? []).map(dialogue => ({
    id: dialogue.id, name: dialogue.label, ...(dialogue.who ? { who: dialogue.who, whoName: aiCast[dialogue.who].name } : {}),
    sends: nodeExits(dialogue.nodes).filter(item => item.send).map(item => ({ message: item.send!, from: item.label })),
  }));
}
