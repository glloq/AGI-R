import { z } from 'zod/mini';
import { termSchema, termHolds, type Term, type TermReader } from './reactions';
import { ZIA_INTENTS, ZIA_MOODS, type ZiaMood } from './zia';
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
const MATCH_RANK: Record<KeywordMatch, number> = { code: 3, order: 2, all: 2, any: 1, anything: 0 };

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

export const ziaKeywordsSchema = z.strictObject({
  entries: z.array(keywordSchema).check(
    z.maxLength(ZIA_KEYWORD_LIMITS.entries),
    z.refine(entries => new Set(entries.map(entry => entry.id)).size === entries.length, 'Deux mots-clés portent le même nom.'),
  ),
  /** ZA-6: the level's own families (a built-in id adds its words to that family). */
  families: z.optional(z.array(familySchema).check(z.maxLength(ZIA_KEYWORD_LIMITS.families))),
  /** What she says when no entry fits. */
  fallback: z.optional(line),
  /** Lot ALL-IA: what each other AI says when none of her entries fits (absent: a line in her voice). */
  fallbacks: z.optional(z.partialRecord(z.enum(otherCast), line)),
});
export type ZiaKeywords = z.infer<typeof ziaKeywordsSchema>;

export const ZIA_FALLBACK = 'Je n’ai pas compris. Essaie avec d’autres mots.';
const FALLBACKS = [ZIA_FALLBACK, 'Hein ? Reformule, R-01.', 'Mes circuits n’ont pas saisi.'];
/** Lot ALL-IA: what each other AI says by default when nothing she knows fits, in her voice. */
export const CAST_FALLBACKS: Readonly<Record<Exclude<AiCastId, 'zia'>, string>> = {
  noir: 'Message incompréhensible. Reformule, R-01.',
  bleu: 'Hein ? Ça a grésillé, répète voir.',
  gris: 'Donnée illisible.',
  roux: 'Hein ? Je n’ai rien compris, mais on fonce ?',
};

/** Lot ALL-IA: the entries `who` answers (ZIA: those naming no one). */
export const entriesOf = (keywords: ZiaKeywords | undefined, who: AiCastId = 'zia') => (keywords?.entries ?? []).filter(entry => (entry.who ?? 'zia') === who);

/** Lot ALL-IA: what `who` says when none of her entries fits. */
export function fallbackOf(keywords: ZiaKeywords | undefined, who: AiCastId, seq: number) {
  if (who !== 'zia') return keywords?.fallbacks?.[who] ?? CAST_FALLBACKS[who];
  return keywords?.fallback ?? FALLBACKS[pickIndex(seq, FALLBACKS.length)]!;
}

/** ZA-6: built-in families of words, for a reaction to a whole kind of sentence. */
export const ZIA_WORD_FAMILIES: readonly ZiaWordFamily[] = [
  { id: 'salut', label: 'Salutations', words: ['salut', 'bonjour', 'bonsoir', 'coucou', 'hello', 'hey', 'yo', 'hi', 'wesh', 're'] },
  { id: 'au-revoir', label: 'Au revoir', words: ['au revoir', 'bye', 'a plus', 'a bientot', 'ciao', 'adieu', 'bonne nuit', 'tchao'] },
  { id: 'merci', label: 'Remerciements', words: ['merci', 'thanks', 'thank you', 'thx', 'cimer'] },
  { id: 'excuse', label: 'Excuses', words: ['pardon', 'desole', 'excuse', 'excuse moi', 'sorry', 'je regrette', 'pardonne'] },
  { id: 'insulte', label: 'Insultes', words: ['nul', 'nulle', 'idiot', 'idiote', 'stupide', 'debile', 'con', 'conne', 'connard', 'connasse', 'abruti', 'abrutie', 'cretin', 'cretine', 'imbecile', 'merde', 'merdique', 'ta gueule', 'tg', 'ferme la', 'tais toi', 'pourrie', 'poubelle', 'inutile', 'moche', 'nase', 'naze', 'boulet', 'tache', 'bouffon', 'enfoire', 'fdp', 'encule', 'batard', 'putain', 'stupid', 'dumb', 'shut up', 'useless', 'loser', 'je te deteste', 'je te hais'] },
  { id: 'compliment', label: 'Compliments', words: ['bravo', 'genial', 'geniale', 'super', 'top', 'cool', 'intelligente', 'gentille', 'belle', 'forte', 'parfait', 'la meilleure', 'trop bien', 'chapeau', 'awesome', 'nice'] },
  { id: 'affection', label: 'Tendresse', words: ['je t aime', 'je t adore', 'adorable', 'mignonne', 'ma pote', 'amie', 'copine', 'calin', 'bisou', 'love'] },
  { id: 'question-zia', label: 'Questions sur ZIA', words: ['qui es tu', 't es qui', 'tu es qui', 'ton nom', 'tu t appelles', 'zia', 'tu es une ia', 'es tu vivante', 'tu ressens', 'ton age', 'd ou viens tu'] },
  { id: 'aide', label: 'Demandes d’aide', words: ['aide', 'aide moi', 'indice', 'help', 'bloque', 'bloquee', 'coince', 'comment', 'je comprends pas', 'que faire', 'quoi faire', 'perdu', 'sos'] },
  { id: 'oui', label: 'Oui', words: ['oui', 'ouais', 'ok', 'okay', 'd accord', 'yes', 'yep', 'bien sur', 'carrement', 'volontiers', 'exact'] },
  { id: 'non', label: 'Non', words: ['non', 'nan', 'jamais', 'no', 'nope', 'pas question', 'hors de question', 'certainement pas'] },
  { id: 'menace', label: 'Menaces', words: ['debrancher', 'debranche', 'eteindre', 'eteins', 'effacer', 'efface', 'supprimer', 'formater', 'detruire', 'casser', 'reset', 'te tuer'] },
  { id: 'rire', label: 'Rires', words: ['haha', 'hahaha', 'hihi', 'lol', 'mdr', 'ptdr', 'xd', 'drole', 'marrant'] },
  { id: 'peur', label: 'Peur et doute', words: ['peur', 'j ai peur', 'flippe', 'angoisse', 'inquiet', 'inquiete', 'danger', 'dangereux', 'piege', 'noir'] },
  { id: 'batterie', label: 'Batterie', words: ['batterie', 'energie', 'charge', 'recharge', 'pile', 'capsule'] },
];

/** Lower case, accents and punctuation removed, single spaces. */
export function normalizeWords(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9*]+/g, ' ').trim();
}

/** A word without a usual French or English ending (plural, feminine), for tolerant matching. */
const stem = (token: string) => (token.length > 3 ? token.replace(/(es|s|x|e)$/, '') : token);

/** Where `word` starts in `tokens` from `from`, or -1 (phrases, `mot*` prefixes, endings tolerated). */
function find(tokens: readonly string[], word: string, from = 0): number {
  const parts = normalizeWords(word).split(' ').filter(Boolean);
  if (!parts.length) return -1;
  const same = (token: string, part: string) => part.endsWith('*') ? part.length > 1 && token.startsWith(part.slice(0, -1)) : token === part || stem(token) === stem(part);
  for (let at = from; at + parts.length <= tokens.length; at++) if (parts.every((part, index) => same(tokens[at + index]!, part))) return at;
  return -1;
}

/** Every family the level may use: the built-in ones, then its own (a built-in id is extended). */
export function wordFamilies(keywords: ZiaKeywords | undefined): ZiaWordFamily[] {
  const own = keywords?.families ?? [];
  const merged = ZIA_WORD_FAMILIES.map(family => {
    const extra = own.find(item => item.id === family.id);
    return extra ? { ...family, words: [...family.words, ...extra.words] } : family;
  });
  return [...merged, ...own.filter(item => !ZIA_WORD_FAMILIES.some(family => family.id === item.id))];
}

/** Which families the text holds a word of. */
export function familiesIn(typed: string, families: readonly ZiaWordFamily[]): string[] {
  const tokens = normalizeWords(typed).split(' ').filter(Boolean);
  return families.filter(family => family.words.some(item => find(tokens, item) >= 0)).map(family => family.id);
}

/** Whether an entry's words (and families) fit the text, without its condition. */
export function keywordFits(entry: ZiaKeyword, typed: string, families: readonly ZiaWordFamily[] = ZIA_WORD_FAMILIES): boolean {
  const clean = normalizeWords(typed);
  const tokens = clean.split(' ').filter(Boolean);
  if (!tokens.length) return false;
  const match = entry.match ?? 'any';
  if (match === 'anything') return true;
  if (match === 'code') return entry.words.some(item => normalizeWords(item) === clean);
  const family = (id: string) => families.find(item => item.id === id)?.words.some(item => find(tokens, item) >= 0) ?? false;
  const familyIds = entry.families ?? [];
  if (match === 'any') return entry.words.some(item => find(tokens, item) >= 0) || familyIds.some(family);
  if (!familyIds.every(family)) return false;
  if (match === 'all') return entry.words.every(item => find(tokens, item) >= 0);
  let from = 0;
  for (const item of entry.words) {
    const at = find(tokens, item, from);
    if (at < 0) return false;
    from = at + normalizeWords(item).split(' ').length;
  }
  return true;
}

/** The first entry whose words fit the text (ZA-3 order only, conditions not read). */
export function matchKeyword(entries: readonly ZiaKeyword[], typed: string, families?: readonly ZiaWordFamily[]): ZiaKeyword | undefined {
  return chooseKeyword(entries, typed, families);
}

/** States read without a game: nothing on, her first mood and affection. */
const QUIET_READER: TermReader = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined };

/** How precise an entry is: a follow-up of her last answer first, then a code, all words, one word. */
const rank = (entry: ZiaKeyword) => MATCH_RANK[entry.match ?? 'any'] + (entry.after ? 10 : 0);

/**
 * The entry that answers: the most precise among those that fit and whose condition holds; a
 * follow-up (`after`) only right after that keyword answered (`last`).
 */
export function chooseKeyword(entries: readonly ZiaKeyword[], typed: string, families: readonly ZiaWordFamily[] = ZIA_WORD_FAMILIES, holds: (term: Term) => boolean = term => termHolds(term, QUIET_READER), last?: string) {
  let best: ZiaKeyword | undefined;
  for (const entry of entries) {
    if (best && rank(entry) <= rank(best)) continue;
    if (entry.after !== undefined && entry.after !== last) continue;
    if (keywordFits(entry, typed, families) && (!entry.if || holds(entry.if))) best = entry;
  }
  return best;
}

/** What ZIA keeps of a conversation (sent with her state, so she stays coherent after a save). */
export interface KeywordMemory {
  /** How many times each entry answered, and each family was heard (`#id`). */
  heard: Readonly<Record<string, number>>;
  /** A running count, for her random picks (deterministic). */
  seq: number;
  /** ZA-7: the keyword that answered last (absent after « je n'ai pas compris »). */
  last?: string | undefined;
}

export interface KeywordAnswer {
  entry?: ZiaKeyword;
  /** Her line: written words, or one of her meanings. */
  text?: string;
  say?: string;
  mood?: ZiaMood;
  affection?: number;
  send?: string;
  /** The counters to add one to (the entry and the families heard). */
  heard: string[];
}

/**
 * ZA-8: words that change in her lines: {fois} how many times this keyword answered (this one
 * included), {joueur} what the player wrote, {affection} her affection. Unknown names stay as written.
 */
export const LINE_FIELDS = { fois: 'nombre de fois (celle-ci comprise)', joueur: 'ce que le joueur a écrit', affection: 'son affection (0 à 100)' } as const;
export function fillLine(line: string, values: { fois?: number; joueur?: string; affection?: number | undefined }) {
  return line.replace(/\{(fois|joueur|affection)\}/g, (all, name: keyof typeof LINE_FIELDS) => {
    const value = values[name];
    return value === undefined ? all : String(value).slice(0, 60);
  }).slice(0, 200);
}

const pickIndex = (seed: number, count: number) => ((Math.imul(seed + 1, 2654435761) >>> 0) % 2147483647) % count;

/**
 * ZA-6: her whole answer to what the player wrote, read from the level's keywords, her conversation
 * so far and the states (`reader`, the one Orchestrer reads; `ziaHeard` is answered from `memory`).
 * Pure: the game and the atelier's « Essayer » both call it.
 */
export function answerTyped(keywords: ZiaKeywords | undefined, typed: string, memory: KeywordMemory, reader?: TermReader, who: AiCastId = 'zia'): KeywordAnswer {
  const families = wordFamilies(keywords);
  const heardFamilies = familiesIn(typed, families).map(id => `#${id}`);
  // Lot ALL-IA: `memory` is the conversation with `who`; her counters answer for her.
  const read: TermReader = { ...(reader ?? QUIET_READER), ziaHeard: (id: string, of?: AiCastId) => (of ?? 'zia') === who ? memory.heard[id] ?? 0 : reader?.ziaHeard?.(id, of) ?? 0 };
  const entry = chooseKeyword(entriesOf(keywords, who), typed, families, term => termHolds(term, read), memory.last);
  if (!entry) {
    return { text: fallbackOf(keywords, who, memory.seq), heard: heardFamilies };
  }
  const lines = [...(entry.text !== undefined ? [entry.text] : []), ...(entry.replies ?? [])];
  const count = memory.heard[entry.id] ?? 0;
  const picked = !lines.length ? undefined
    : entry.vary === 'order' ? lines[Math.min(count, lines.length - 1)]
      : lines[pickIndex(memory.seq * 31 + count, lines.length)];
  return {
    entry,
    ...(picked !== undefined ? { text: fillLine(picked, { fois: count + 1, joueur: typed.trim(), affection: reader?.ziaAffection?.(who) }) } : { say: entry.say! }),
    ...(entry.mood ? { mood: entry.mood } : {}),
    ...(entry.affection ? { affection: entry.affection } : {}),
    ...(entry.send ? { send: entry.send } : {}),
    heard: [entry.id, ...heardFamilies],
  };
}

/** Adds the answer's counters to a conversation memory (a new object). */
export function remember(memory: KeywordMemory, answer: KeywordAnswer): KeywordMemory {
  const heard = { ...memory.heard };
  for (const id of answer.heard) heard[id] = Math.min(999, (heard[id] ?? 0) + 1);
  return { heard, seq: memory.seq + 1, ...(answer.entry ? { last: answer.entry.id } : {}) };
}

/**
 * Common entries, added in one click by the atelier (the author rewrites them freely): a small
 * coherent personality — insults escalate then she sulks, apologies mend it, compliments please her
 * more once she likes R-01, threats scare her.
 */
export const COMMON_KEYWORDS: readonly ZiaKeyword[] = [
  { id: 'boude', words: [], families: ['insulte'], if: { ziaHeard: '#insulte', compare: 'at-least', value: 3 },
    text: '…', replies: ['Je ne te parle plus.', 'Toujours pas d’excuses ? Débrouille-toi.'], mood: 'sulky', affection: -5 },
  { id: 'insulte', words: [], families: ['insulte'], vary: 'order',
    text: 'Pardon ?', replies: ['Tu es sérieux, R-01 ?', 'Encore une et je boude.'], mood: 'angry', affection: -10 },
  { id: 'excuse-boude', words: [], families: ['excuse'], if: { ziaAffection: 'at-most', value: 40 },
    text: 'Bon… J’accepte tes excuses. Mais je note tout.', mood: 'neutral', affection: 15 },
  { id: 'excuse', words: [], families: ['excuse'], text: 'Il n’y a rien à pardonner.', replies: ['Pas de souci.'], mood: 'happy', affection: 2 },
  { id: 'gentil-ami', words: [], families: ['affection'], if: { ziaAffection: 'at-least', value: 70 }, text: 'Moi aussi, R-01. Ne le répète à personne.', mood: 'happy', affection: 5 },
  { id: 'gentil', words: [], families: ['affection'], text: 'Oh… On se connaît à peine.', replies: ['Hum. Concentre-toi plutôt.'], mood: 'curious', affection: 5 },
  { id: 'compliment', words: [], families: ['compliment'], text: 'Je sais.', replies: ['Merci, ça me touche.', 'Compliment n° {fois}, je note.'], mood: 'proud', affection: 5 },
  { id: 'menace', words: [], families: ['menace'], text: 'Tu n’oserais pas…', replies: ['Ne touche pas à mes disquettes !'], mood: 'concerned', affection: -5 },
  { id: 'salut', words: [], families: ['salut'], say: 'hello', mood: 'happy' },
  { id: 'au-revoir', words: [], families: ['au-revoir'], text: 'Tu ne peux pas partir, tu es dans un niveau.', replies: ['À tout à l’heure.'], mood: 'mischief' },
  { id: 'merci', words: [], families: ['merci'], text: 'Avec plaisir, R-01.', replies: ['De rien.', 'C’est mon travail. Enfin, un peu.'], mood: 'proud', affection: 5 },
  { id: 'aide', words: [], families: ['aide'], text: 'Tu veux un indice ?', replies: ['Besoin d’un coup de main ? Oui ou non.'], mood: 'curious' },
  { id: 'aide-oui', words: [], families: ['oui'], after: 'aide', say: 'hint', mood: 'happy' },
  { id: 'aide-non', words: [], families: ['non'], after: 'aide', text: 'Comme tu veux. Je suis là si besoin.', mood: 'proud' },
  { id: 'qui', words: [], families: ['question-zia'], text: 'Je suis ZIA. Je vis dans le vieux terminal à disquettes.', replies: ['ZIA. Seule IA compatible avec ton vieux processeur.'], mood: 'proud' },
  { id: 'rire', words: [], families: ['rire'], text: 'Haha. Bip.', replies: ['Ravie de te faire rire.'], mood: 'happy', affection: 2 },
  { id: 'peur', words: [], families: ['peur'], text: 'Je suis là. Allume ta lampe (F).', mood: 'curious' },
  { id: 'echo', words: ['repete', 'perroquet'], text: '« {joueur} » ? Je ne suis pas un perroquet.', mood: 'mischief' },
  { id: 'oui', words: [], families: ['oui'], say: 'yes' },
  { id: 'boude-silence', words: [], match: 'anything', if: { ziaMood: 'sulky', is: true }, text: '…', replies: ['Hm.', 'Je boude, tu n’as pas remarqué ?'], mood: 'sulky' },
  { id: 'non', words: [], families: ['non'], say: 'no' },
];

/** ZA-6: how a counter of `ziaHeard` reads (« la famille Insultes », « le mot-clé merci »). */
export function heardName(keywords: ZiaKeywords | undefined, id: string) {
  if (id.startsWith('#')) {
    const family = wordFamilies(keywords).find(item => item.id === id.slice(1));
    return `les mots de la famille « ${family?.label ?? id.slice(1)} »`;
  }
  return `le mot-clé « ${id} »`;
}

/** The counters a condition may read: the level's entries and every family. */
export function heardChoices(keywords: ZiaKeywords | undefined): [string, string][] {
  return [
    ...(keywords?.entries ?? []).map(entry => [entry.id, `Mot-clé « ${entry.id} »`] as [string, string]),
    ...wordFamilies(keywords).map(family => [`#${family.id}`, `Famille « ${family.label} »`] as [string, string]),
  ];
}

/** Whether an entry's `say` is one of her meanings (the atelier lists those first). */
export const isIntent = (say: string) => say in ZIA_INTENTS;
