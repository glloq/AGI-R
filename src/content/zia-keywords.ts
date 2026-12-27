import { z } from 'zod/mini';
import { termSchema } from './reactions';
import { ZIA_MOODS, type ZiaMood } from './zia';
import { aiCastIds, type AiCastId } from './ai-cast';

/** Lot ALL-IA: the other AIs of the cast, who may answer the phone too. */
const otherCast = aiCastIds.filter(id => id !== 'zia') as [Exclude<AiCastId, 'zia'>, ...Exclude<AiCastId, 'zia'>[]];

/**
 * ZIA's keywords (lot ZA-3, greg's answer 486; ZA-6, greg 2026-12-13 3 h): where her network is
 * good enough, the player writes to her freely on the phone and she answers like a small
 * pseudo-AI. Each entry listens for words, word families (insults, thanks…), a sequence of words or
 * an exact code; it may hold only under a condition (her affection, her mood, how often she heard it
 * — any « Seulement si » of Orchestrer) and varies its answer (in turn, the last one kept: an
 * escalation; or at random). The most precise entry wins: a code, then all words or a sequence,
 * then a single word; between equals, the first in the list. Optional fields, no schema bump.
 */
/** Lot ALL-IA: 128 entries for the five AIs together (32 when ZIA alone answered). */
export const ZIA_KEYWORD_LIMITS = { entries: 128, words: 12, word: 40, typed: 120, replies: 6, families: 16, familyWords: 60, entryFamilies: 4 } as const;

const message = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,62}$/));
const slug = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/));
const line = z.string().check(z.minLength(1), z.maxLength(200));
const word = z.string().check(z.minLength(1), z.maxLength(ZIA_KEYWORD_LIMITS.word));

/** How an entry's words are looked for in what the player wrote. */
export const KEYWORD_MATCHES = {
  any: 'un de ces mots',
  all: 'tous ces mots',
  order: 'ces mots dans l’ordre',
  code: 'exactement ce code',
  anything: 'n’importe quoi (si rien d’autre ne répond)',
} as const;
export type KeywordMatch = keyof typeof KEYWORD_MATCHES;

export const KEYWORD_VARY = { random: 'au hasard', order: 'chacune son tour (la dernière reste)' } as const;

const keywordSchema = z.strictObject({
  id: slug,
  /** Words or short phrases (accents and capitals ignored, plurals tolerated, `mot*` = starts with). */
  words: z.array(word).check(z.maxLength(ZIA_KEYWORD_LIMITS.words)),
  /** ZA-6: families of words (built in or the level's), any of their words counts. */
  families: z.optional(z.array(slug).check(z.minLength(1), z.maxLength(ZIA_KEYWORD_LIMITS.entryFamilies))),
  /** ZA-6: how the words are looked for (absent: one of them). */
  match: z.optional(z.enum(Object.keys(KEYWORD_MATCHES) as [KeywordMatch, ...KeywordMatch[]])),
  /** ZA-7: only right after this keyword answered (a follow-up: « oui » to her question). */
  after: z.optional(slug),
  /** ZA-6: only when this holds (read before she answers). */
  if: z.optional(termSchema),
  /** Her answer: the author's words, or a line of one of her meanings. */
  text: z.optional(line),
  say: z.optional(slug),
  /** ZA-6: other answers she may give instead of `text`. */
  replies: z.optional(z.array(line).check(z.minLength(1), z.maxLength(ZIA_KEYWORD_LIMITS.replies))),
  /** ZA-6: how she picks among her answers (absent: at random). */
  vary: z.optional(z.enum(['random', 'order'])),
  mood: z.optional(z.enum(Object.keys(ZIA_MOODS) as [ZiaMood, ...ZiaMood[]])),
  /** ZA-4: how much it changes her affection. */
  affection: z.optional(z.int().check(z.gte(-100), z.lte(100))),
  /** The message it sends to the logic, if any. */
  send: z.optional(message),
  /** Lot ALL-IA (greg 2026-12-20): which AI of the cast answers it, when the player writes to her (absent: ZIA). */
  who: z.optional(z.enum(otherCast)),
}).check(
  z.refine(entry => entry.text !== undefined || entry.say !== undefined || entry.replies !== undefined, 'Une réponse de ZIA est nécessaire.'),
  z.refine(entry => entry.match === 'anything' || entry.words.length > 0 || (entry.families?.length ?? 0) > 0, 'Des mots ou une famille de mots sont nécessaires.'),
);
export type ZiaKeyword = z.infer<typeof keywordSchema>;

const familySchema = z.strictObject({
  id: slug,
  label: z.string().check(z.minLength(1), z.maxLength(40)),
  words: z.array(word).check(z.minLength(1), z.maxLength(ZIA_KEYWORD_LIMITS.familyWords)),
});
export type ZiaWordFamily = z.infer<typeof familySchema>;

/** REPLIQUES-1 (docs/192): the lines of one subject, by tone (`talk/base.ts`); a tone absent keeps the AI's own. */
const talkLine = z.array(line).check(z.minLength(1), z.maxLength(ZIA_KEYWORD_LIMITS.replies));
const talkLinesSchema = z.strictObject({
  warm: z.optional(talkLine), teasing: z.optional(talkLine), low: z.optional(talkLine), close: z.optional(talkLine), again: z.optional(talkLine),
});
export type TalkLines = { readonly [K in keyof z.infer<typeof talkLinesSchema>]: readonly string[] | undefined };

/** An AI's base of conversation in this level: the subjects dropped, the lines rewritten. */
const talkSchema = z.strictObject({
  off: z.optional(z.array(slug).check(z.minLength(1), z.maxLength(100))),
  lines: z.optional(z.record(slug, talkLinesSchema)),
});
export type ZiaTalk = z.infer<typeof talkSchema>;

export const ziaKeywordsSchema = z.strictObject({
  entries: z.array(keywordSchema).check(
    z.maxLength(ZIA_KEYWORD_LIMITS.entries),
    z.refine(entries => new Set(entries.map(entry => entry.id)).size === entries.length, 'Deux mots-clés portent le même nom.'),
  ),
  /** ZA-6: the level's own families (a built-in id adds its words to that family). */
  families: z.optional(z.array(familySchema).check(z.maxLength(ZIA_KEYWORD_LIMITS.families))),
  /** REPLIQUES-1: the AIs who answer from their base of conversation what no entry answers. */
  talk: z.optional(z.partialRecord(z.enum(aiCastIds), talkSchema)),
  /** What she says when no entry fits. */
  fallback: z.optional(line),
  /** Lot ALL-IA: what each other AI says when none of her entries fits (absent: a line in her voice). */
  fallbacks: z.optional(z.partialRecord(z.enum(otherCast), line)),
});
export type ZiaKeywords = z.infer<typeof ziaKeywordsSchema>;

/** Lot ALL-IA: the entries `who` answers (ZIA: those naming no one). */
export const entriesOf = (keywords: ZiaKeywords | undefined, who: AiCastId = 'zia') => (keywords?.entries ?? []).filter(entry => (entry.who ?? 'zia') === who);

/** Whether the level gives `who` something to answer the player's own words with. */
export const listens = (keywords: ZiaKeywords | undefined, who: AiCastId) => keywords?.talk?.[who] !== undefined || entriesOf(keywords, who).length > 0;
