import { z } from 'zod/mini';
import { ZIA_INTENTS, ZIA_MOODS, type ZiaMood } from './zia';

/**
 * ZIA's keywords (lot ZA-3, greg's answer 486): where her network is good enough to answer, the
 * player may write to her freely on the phone; she answers the first entry whose words (or
 * synonyms) the text holds, else her « I don't understand ». An entry may also send a message to
 * the logic (« Quand « … » est envoyé »), like an answer button. Optional field, no schema bump.
 */
export const ZIA_KEYWORD_LIMITS = { entries: 32, words: 12, word: 40, typed: 120 } as const;

const message = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,62}$/));
const keywordSchema = z.strictObject({
  id: z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/)),
  /** Words or short phrases that call this answer (accents and capitals ignored). */
  words: z.array(z.string().check(z.minLength(1), z.maxLength(ZIA_KEYWORD_LIMITS.word))).check(z.minLength(1), z.maxLength(ZIA_KEYWORD_LIMITS.words)),
  /** Her answer: the author's words, or a line of one of her meanings. */
  text: z.optional(z.string().check(z.minLength(1), z.maxLength(200))),
  say: z.optional(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/))),
  mood: z.optional(z.enum(Object.keys(ZIA_MOODS) as [ZiaMood, ...ZiaMood[]])),
  /** ZA-4: how much it changes her affection. */
  affection: z.optional(z.int().check(z.gte(-100), z.lte(100))),
  /** The message it sends to the logic, if any. */
  send: z.optional(message),
}).check(z.refine(entry => entry.text !== undefined || entry.say !== undefined, 'Une réponse de ZIA est nécessaire.'));
export type ZiaKeyword = z.infer<typeof keywordSchema>;

export const ziaKeywordsSchema = z.strictObject({
  entries: z.array(keywordSchema).check(
    z.maxLength(ZIA_KEYWORD_LIMITS.entries),
    z.refine(entries => new Set(entries.map(entry => entry.id)).size === entries.length, 'Deux mots-clés portent le même nom.'),
  ),
  /** What she says when no entry fits. */
  fallback: z.optional(z.string().check(z.minLength(1), z.maxLength(200))),
});
export type ZiaKeywords = z.infer<typeof ziaKeywordsSchema>;

export const ZIA_FALLBACK = 'Je n’ai pas compris. Essaie avec d’autres mots.';

/** Lower case, accents and punctuation removed, single spaces. */
export function normalizeWords(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The first entry whose words the typed text holds (whole words), or undefined. */
export function matchKeyword(entries: readonly ZiaKeyword[], typed: string): ZiaKeyword | undefined {
  const text = ` ${normalizeWords(typed)} `;
  if (!text.trim()) return undefined;
  return entries.find(entry => entry.words.some(word => {
    const clean = normalizeWords(word);
    return clean !== '' && text.includes(` ${clean} `);
  }));
}

/** Common entries, added in one click by the atelier (the author rewrites them freely). */
export const COMMON_KEYWORDS: readonly ZiaKeyword[] = [
  { id: 'salut', words: ['salut', 'bonjour', 'coucou', 'hello', 'hey'], say: 'hello', mood: 'happy' },
  { id: 'merci', words: ['merci', 'thanks', 'super', 'genial'], text: 'Avec plaisir, R-01.', mood: 'proud', affection: 5 },
  { id: 'aide', words: ['aide', 'indice', 'help', 'bloque', 'comment'], say: 'hint', mood: 'curious' },
  { id: 'qui', words: ['qui es tu', 't es qui', 'zia', 'ton nom'], text: 'Je suis ZIA. Je vis dans le vieux terminal à disquettes.', mood: 'proud' },
  { id: 'insulte', words: ['nulle', 'idiote', 'stupide', 'tais toi'], say: 'angry', mood: 'angry', affection: -10 },
  { id: 'gentil', words: ['je t aime', 'adorable', 'gentille', 'bravo zia'], text: 'Oh… merci. Ne le dis à personne.', mood: 'happy', affection: 10 },
  { id: 'oui', words: ['oui', 'ok', 'd accord', 'yes'], say: 'yes' },
  { id: 'non', words: ['non', 'jamais', 'no'], say: 'no' },
];

/** Whether an entry's `say` is one of her meanings (the atelier lists those first). */
export const isIntent = (say: string) => say in ZIA_INTENTS;
