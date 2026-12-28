import * as z from 'zod/mini';
import type { FaceId } from './console-faces';

/**
 * ZIA in the game (lots Z-3 to Z-7, docs/72 § 7; greg 2026-12-12): her moods, the quality of her
 * network, the intents of her generic lines. Data only; the lines themselves are written in
 * `zia-lines.ts`, loaded with her interface on demand.
 */

/**
 * Her moods (Z-7): each shows a face of the console set (avatar, screens). Set by « ZIA écrit » or
 * left as it was; `neutral` at the start of a level.
 */
export const ZIA_MOODS = {
  neutral: { label: 'calme', face: 'neutral' },
  happy: { label: 'joyeuse', face: 'happy' },
  mischief: { label: 'taquine', face: 'mischief' },
  proud: { label: 'fière', face: 'proud' },
  curious: { label: 'curieuse', face: 'curious' },
  concerned: { label: 'inquiète', face: 'concerned' },
  sulky: { label: 'vexée', face: 'suspicious' },
  sleepy: { label: 'fatiguée', face: 'sleepy' },
  /** Z-10 (greg answer 483): she may get angry. */
  angry: { label: 'énervée', face: 'angry' },
} as const satisfies Record<string, { label: string; face: FaceId }>;
export type ZiaMood = keyof typeof ZIA_MOODS;
export const ziaMoods = Object.keys(ZIA_MOODS) as [ZiaMood, ...ZiaMood[]];

/**
 * Quality of her network where R-01 stands (Z-4, greg 2026-12-12): 3 good, 2 medium (her words
 * come letter by letter), 1 weak (she writes, nobody can answer, no picture), 0 none (no exchange
 * in the interface: she speaks through a speaker, in a bubble of the 3D view).
 */
export type ZiaNetwork = 0 | 1 | 2 | 3;
export const ZIA_NETWORK_WORDS: Readonly<Record<ZiaNetwork, string>> = { 3: 'bon', 2: 'moyen', 1: 'faible', 0: 'coupé' };
/** A room without a setting has the good network. */
export const ZIA_NETWORK_DEFAULT: ZiaNetwork = 3;
/** How far a speaker carries the words of an AI in its room (m), unless its own `ai.reach` says otherwise (docs/213). */
export const SPEAKER_REACH = 8;
export const SPEAKER_REACH_LIMITS = [1, 30] as const;
/** Network zones in one room at most (docs/213). */
export const ZIA_ZONES = 12;
/** From this quality the player may answer her (choices) and see her pictures. */
export const ZIA_ANSWER_NETWORK: ZiaNetwork = 2;

/**
 * Intents of her generic lines (Z-7, greg answer 117): « ZIA écrit » may name one instead of a
 * text; one line of that meaning is drawn (deterministically) in her current mood's tone.
 */
export const ZIA_INTENTS = {
  hello: 'saluer',
  bravo: 'féliciter',
  fail: 'consoler un échec',
  hint: 'encourager à chercher',
  wait: 'faire patienter',
  bye: 'dire au revoir',
  chat: 'bavarder',
  /** Z-10 (greg answer 483): typical replies, several lines of the same meaning each. */
  yes: 'dire oui',
  no: 'dire non',
  angry: 's’énerver',
  sulk: 'bouder',
  direction: 'montrer une direction',
  'big-z': 'renvoyer au formulaire de BIG Z',
  /** REPLIQUES-3 (docs/192): the meanings of the ready-made dialogues. */
  welcome: 'accueillir dans un lieu',
  offer: 'proposer son aide',
  nudge: 'relancer le joueur',
  warn: 'mettre en garde',
  comfort: 'rassurer',
  surprise: 's’étonner',
  thanks: 'remercier',
  sorry: 's’excuser',
} as const;
export type ZiaIntent = keyof typeof ZIA_INTENTS;
export const ziaIntents = Object.keys(ZIA_INTENTS) as [ZiaIntent, ...ZiaIntent[]];

/** The mood a typical reply puts her in when the author names none (Z-10). */
export const ZIA_INTENT_MOODS: Partial<Readonly<Record<ZiaIntent, ZiaMood>>> = { angry: 'angry', sulk: 'sulky' };

/**
 * Directions she may show (Z-10, « donne une direction ») : a big symbol in her message, and the
 * words her line says in place of `{dir}`.
 */
export const ZIA_DIRECTIONS = {
  left: { symbol: '←', words: 'à gauche' },
  right: { symbol: '→', words: 'à droite' },
  ahead: { symbol: '↑', words: 'tout droit' },
  back: { symbol: '↓', words: 'derrière toi' },
  up: { symbol: '⇡', words: 'en haut' },
  down: { symbol: '⇣', words: 'en bas' },
} as const;
export type ZiaDirection = keyof typeof ZIA_DIRECTIONS;
export const ziaDirections = Object.keys(ZIA_DIRECTIONS) as [ZiaDirection, ...ZiaDirection[]];

/**
 * The author's typical replies of a level (Z-10): lines of the same meaning, one drawn each time;
 * an id of {@link ZIA_INTENTS} replaces her own lines for that meaning, any other id adds a meaning.
 */
export const ZIA_REPLY_LIMITS = { replies: 24, lines: 12, line: 200 } as const;

const replyId = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/));
const replyText = z.string().check(z.minLength(1), z.maxLength(ZIA_REPLY_LIMITS.line));
const replySchema = z.strictObject({
  id: replyId,
  /** How the Lab names it (« ZIA dit … »). */
  label: z.string().check(z.minLength(1), z.maxLength(40)),
  /** Lines of the same meaning; `{dir}` stands for the words of a direction. */
  lines: z.array(replyText).check(z.minLength(1), z.maxLength(ZIA_REPLY_LIMITS.lines)),
  /** The mood it puts her in, when the message names none. */
  mood: z.optional(z.enum(Object.keys(ZIA_MOODS) as [ZiaMood, ...ZiaMood[]])),
}).check(z.refine(reply => new Set(reply.lines).size === reply.lines.length, 'Phrase en double.'));
export type ZiaReply = z.infer<typeof replySchema>;
export const ziaRepliesSchema = z.array(replySchema).check(
  z.maxLength(ZIA_REPLY_LIMITS.replies),
  z.refine(replies => new Set(replies.map(reply => reply.id)).size === replies.length, 'Deux répliques types portent le même nom.'),
);

/** Whether `say` names a meaning ZIA knows in this level: one of hers, or one of the author's. */
export const ziaKnows = (say: string, replies: readonly Pick<ZiaReply, 'id'>[] | undefined) =>
  say in ZIA_INTENTS || (replies?.some(reply => reply.id === say) ?? false);

/** ZA-4 (greg's answer 488): her affection for R-01, 0 to 100; 50 at the first play. */
export const ZIA_AFFECTION_START = 50;
/** Under it she answers coldly (her lines in a sulky tone), over the other warmly, unless the message sets her mood. */
export const ZIA_AFFECTION_TONES = { cold: 25, warm: 75 } as const;
export const clampAffection = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
/** The tone of her lines for an affection, when the message names no mood. */
export function affectionTone(affection: number, mood: ZiaMood): ZiaMood {
  return affection < ZIA_AFFECTION_TONES.cold ? 'sulky' : affection > ZIA_AFFECTION_TONES.warm ? 'happy' : mood;
}

/** Choices one message offers at most; messages kept in her conversation. */
export const ZIA_LIMITS = { choices: 4, history: 30, pending: 8, replied: 250 } as const;

/**
 * The typical replies a level offers, as the Lab lists them: the author's first (theirs replace
 * hers of the same id), then hers (« Sa réplique : dire oui »).
 */
export function ziaReplyChoices(replies: readonly Pick<ZiaReply, 'id' | 'label'>[] | undefined): [string, string][] {
  const own = replies ?? [];
  return [
    ...own.map(reply => [reply.id, reply.id in ZIA_INTENTS ? `${reply.label} (réécrite)` : reply.label] as [string, string]),
    ...ziaIntents.filter(intent => !own.some(reply => reply.id === intent)).map(intent => [intent, `Sa réplique : ${ZIA_INTENTS[intent]}`] as [string, string]),
  ];
}
