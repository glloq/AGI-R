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
} as const;
export type ZiaIntent = keyof typeof ZIA_INTENTS;
export const ziaIntents = Object.keys(ZIA_INTENTS) as [ZiaIntent, ...ZiaIntent[]];

/** Choices one message offers at most; messages kept in her conversation. */
export const ZIA_LIMITS = { choices: 4, history: 30, pending: 8 } as const;
